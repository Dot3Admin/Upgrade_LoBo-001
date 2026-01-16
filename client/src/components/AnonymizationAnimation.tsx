import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { CharacterMetadata } from '@shared/schema';

interface AnonymizationAnimationProps {
  isOpen: boolean;
  onComplete: () => void;
  characters: CharacterMetadata[];
  onAnimationComplete?: () => void;
}

const GLITCH_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?/~`ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function GlitchText({ 
  originalText, 
  targetText, 
  isAnimating,
  delay = 0
}: { 
  originalText: string; 
  targetText: string; 
  isAnimating: boolean;
  delay?: number;
}) {
  const [displayText, setDisplayText] = useState(originalText);
  const [phase, setPhase] = useState<'original' | 'glitching' | 'resolved'>('original');

  useEffect(() => {
    if (!isAnimating) {
      setDisplayText(originalText);
      setPhase('original');
      return;
    }

    const startTimer = setTimeout(() => {
      setPhase('glitching');
      
      let iteration = 0;
      const maxIterations = 15;
      const intervalDuration = 50;
      
      const glitchInterval = setInterval(() => {
        iteration++;
        
        if (iteration >= maxIterations) {
          clearInterval(glitchInterval);
          setDisplayText(targetText);
          setPhase('resolved');
          return;
        }
        
        const progress = iteration / maxIterations;
        const resolvedLength = Math.floor(targetText.length * progress);
        
        let newText = '';
        for (let i = 0; i < targetText.length; i++) {
          if (i < resolvedLength) {
            newText += targetText[i];
          } else {
            newText += GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
          }
        }
        setDisplayText(newText);
      }, intervalDuration);

      return () => clearInterval(glitchInterval);
    }, delay);

    return () => clearTimeout(startTimer);
  }, [isAnimating, originalText, targetText, delay]);

  return (
    <span 
      className={`font-mono transition-colors duration-200 ${
        phase === 'original' ? 'text-rose-400' :
        phase === 'glitching' ? 'text-amber-400' :
        'text-emerald-400'
      }`}
    >
      {displayText}
    </span>
  );
}

export function AnonymizationAnimation({
  isOpen,
  onComplete,
  characters,
  onAnimationComplete
}: AnonymizationAnimationProps) {
  const { i18n } = useTranslation();
  const [isAnimating, setIsAnimating] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  const isKorean = i18n.language?.startsWith('ko');

  const formatMetadataLabel = useCallback((char: CharacterMetadata): string => {
    const parts: string[] = [];
    if (char.ageGroup && char.ageGroup !== 'unknown') {
      parts.push(isKorean ? char.ageGroup : char.ageGroup);
    }
    if (char.gender && char.gender !== 'unknown') {
      parts.push(isKorean 
        ? (char.gender === 'male' ? '남성' : char.gender === 'female' ? '여성' : '기타')
        : char.gender
      );
    }
    if (char.occupation && char.occupation !== 'unknown') {
      parts.push(char.occupation.toUpperCase());
    }
    return parts.length > 0 ? parts.join(' ') : (isKorean ? '캐릭터' : 'Character');
  }, [isKorean]);

  useEffect(() => {
    if (isOpen && characters.length > 0) {
      setIsAnimating(false);
      setShowSuccess(false);
      
      const startTimer = setTimeout(() => {
        setIsAnimating(true);
      }, 300);

      const successTimer = setTimeout(() => {
        setShowSuccess(true);
      }, 300 + (characters.length * 200) + 1000);

      const completeTimer = setTimeout(async () => {
        // 먼저 공유 실행 (onAnimationComplete), 그 다음 모달 닫기 (onComplete)
        if (onAnimationComplete) {
          await onAnimationComplete();
        }
        // 공유 완료 후 모달 닫기
        onComplete();
      }, 300 + (characters.length * 200) + 2500);

      return () => {
        clearTimeout(startTimer);
        clearTimeout(successTimer);
        clearTimeout(completeTimer);
      };
    }
  }, [isOpen, characters.length, onComplete, onAnimationComplete]);

  if (characters.length === 0) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent 
        className="bg-slate-950 border-emerald-500/30 max-w-lg p-0 overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-cyan-500/5" />
          <div className="absolute inset-0 opacity-20">
            <div 
              className="absolute inset-0"
              style={{
                backgroundImage: `repeating-linear-gradient(
                  0deg,
                  transparent,
                  transparent 2px,
                  rgba(16, 185, 129, 0.03) 2px,
                  rgba(16, 185, 129, 0.03) 4px
                )`
              }}
            />
          </div>
          
          <div className="relative p-6">
            <div className="flex items-center justify-center mb-6">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="relative"
              >
                <div className="absolute inset-0 bg-emerald-500/20 blur-xl rounded-full" />
                <div className="relative bg-slate-900 border border-emerald-500/40 rounded-full p-4">
                  {showSuccess ? (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300 }}
                    >
                      <ShieldCheck className="w-8 h-8 text-emerald-400" />
                    </motion.div>
                  ) : (
                    <Shield className="w-8 h-8 text-emerald-400 animate-pulse" />
                  )}
                </div>
              </motion.div>
            </div>

            <motion.h3
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center text-lg font-semibold text-white mb-2"
            >
              {isKorean ? '익명화 보호 적용 중...' : 'Applying Anonymization Protection...'}
            </motion.h3>
            
            <p className="text-center text-slate-400 text-sm mb-6">
              {isKorean 
                ? '캐릭터 정보를 안전한 템플릿으로 변환하고 있습니다'
                : 'Converting character data to secure templates'}
            </p>

            <div className="space-y-3 bg-slate-900/50 rounded-lg p-4 border border-slate-800">
              <AnimatePresence>
                {characters.slice(0, 5).map((char, index) => (
                  <motion.div
                    key={char.charKey}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.15 }}
                    className="flex items-center justify-between py-2 px-3 bg-slate-800/50 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400 opacity-50" />
                      <GlitchText
                        originalText={char.displayName || char.originalName}
                        targetText={`{{${char.charKey}}}`}
                        isAnimating={isAnimating}
                        delay={index * 200}
                      />
                    </div>
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: isAnimating ? 1 : 0.3 }}
                      transition={{ delay: index * 0.2 + 0.5 }}
                      className="text-xs text-slate-500"
                    >
                      → {formatMetadataLabel(char)}
                    </motion.span>
                  </motion.div>
                ))}
                {characters.length > 5 && (
                  <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.6 }}
                    className="text-center text-xs text-slate-500 pt-2"
                  >
                    +{characters.length - 5} {isKorean ? '명 더' : 'more characters'}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence>
              {showSuccess && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg"
                >
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-emerald-400 font-medium text-sm">
                        {isKorean ? '익명화 완료!' : 'Anonymization Complete!'}
                      </p>
                      <p className="text-slate-400 text-xs mt-1">
                        {isKorean 
                          ? '당신의 최애는 완벽히 익명화되었습니다. 독자가 직접 이름을 넣기 전까지 이 소설은 안전한 템플릿 상태입니다.'
                          : 'Your favorite characters are now fully anonymized. This story remains a secure template until readers personalize the names.'}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
