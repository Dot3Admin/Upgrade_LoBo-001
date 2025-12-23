import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const STORAGE_KEY = 'summon_onboarding_completed';

// 8-bit Pixel Art SVG Icons (responsive: smaller on mobile)
const PixelDatabaseIcon = () => (
  <svg viewBox="0 0 16 16" className="mx-auto w-10 h-10 sm:w-12 sm:h-12">
    <rect x="2" y="2" width="12" height="3" fill="#00D9FF" />
    <rect x="2" y="6" width="12" height="3" fill="#00B8D9" />
    <rect x="2" y="10" width="12" height="3" fill="#0097B2" />
    <rect x="3" y="3" width="2" height="1" fill="#FFFFFF" opacity="0.6" />
    <rect x="3" y="7" width="2" height="1" fill="#FFFFFF" opacity="0.6" />
    <rect x="3" y="11" width="2" height="1" fill="#FFFFFF" opacity="0.6" />
    <rect x="11" y="3" width="2" height="1" fill="#FF6B6B" />
    <rect x="11" y="7" width="2" height="1" fill="#4ADE80" />
    <rect x="11" y="11" width="2" height="1" fill="#FBBF24" />
  </svg>
);

const PixelMicrophoneIcon = () => (
  <svg viewBox="0 0 16 16" className="mx-auto w-10 h-10 sm:w-12 sm:h-12">
    {/* Microphone head */}
    <rect x="5" y="1" width="6" height="5" fill="#A855F7" />
    <rect x="6" y="1" width="4" height="1" fill="#C084FC" />
    {/* Microphone grille lines */}
    <rect x="6" y="2" width="4" height="1" fill="#7C3AED" />
    <rect x="6" y="4" width="4" height="1" fill="#7C3AED" />
    {/* Microphone body/stand */}
    <rect x="7" y="6" width="2" height="3" fill="#8B5CF6" />
    {/* Microphone base arc */}
    <rect x="4" y="9" width="1" height="2" fill="#6D28D9" />
    <rect x="11" y="9" width="1" height="2" fill="#6D28D9" />
    <rect x="5" y="11" width="6" height="1" fill="#6D28D9" />
    {/* Stand pole */}
    <rect x="7" y="12" width="2" height="2" fill="#5B21B6" />
    {/* Base */}
    <rect x="5" y="14" width="6" height="1" fill="#4C1D95" />
    {/* Highlight */}
    <rect x="5" y="1" width="1" height="1" fill="#FFFFFF" opacity="0.4" />
  </svg>
);

const PixelEyeIcon = () => (
  <svg viewBox="0 0 16 16" className="mx-auto w-10 h-10 sm:w-12 sm:h-12">
    <rect x="3" y="6" width="10" height="4" fill="#10B981" rx="0" />
    <rect x="2" y="7" width="1" height="2" fill="#10B981" />
    <rect x="13" y="7" width="1" height="2" fill="#10B981" />
    <rect x="6" y="6" width="4" height="4" fill="#FFFFFF" />
    <rect x="7" y="7" width="2" height="2" fill="#1F2937" />
    <rect x="7" y="7" width="1" height="1" fill="#00D9FF" />
    <rect x="4" y="5" width="8" height="1" fill="#059669" />
    <rect x="4" y="10" width="8" height="1" fill="#059669" />
  </svg>
);

interface OnboardingModalProps {
  onComplete?: () => void;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const hasCompleted = localStorage.getItem(STORAGE_KEY);
    if (!hasCompleted) {
      setIsVisible(true);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setIsVisible(false);
    onComplete?.();
  };

  const cards = [
    {
      icon: <PixelDatabaseIcon />,
      title: 'Built on the Public Record',
      description: '"We don\'t peek behind closed doors; we synthesize the public square." SUMMON\'s AI personas are crafted exclusively from publicly available data—official speeches, interviews, and public records.',
      accentColor: '#00D9FF',
    },
    {
      icon: <PixelMicrophoneIcon />,
      title: 'Direct Perspective Beyond Media Bias',
      description: '"Access the unfiltered logic of public figures, free from gatekeepers." Our mission is to reconstruct a figure\'s stance based on their own public records, bypassing traditional media bias. SUMMON is not designed to disparage; it is a technical tool to help users understand a person\'s philosophy through synthetic reasoning.',
      accentColor: '#A855F7',
    },
    {
      icon: <PixelEyeIcon />,
      title: 'Perspective, Not Impersonation',
      description: '"We provide a lens, not a replacement." We are a \'Perspective Search Engine.\' Our goal is not to impersonate, but to provide a tool to view complex issues through different ideological lenses.',
      accentColor: '#10B981',
    },
  ];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.85)' }}
          data-testid="onboarding-modal-backdrop"
        >
          {/* Animated background grid */}
          <div 
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: `
                linear-gradient(rgba(0, 217, 255, 0.1) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0, 217, 255, 0.1) 1px, transparent 1px)
              `,
              backgroundSize: '20px 20px',
            }}
          />

          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-[92%] sm:w-full max-w-3xl max-h-[85vh] sm:max-h-[90vh] overflow-y-auto rounded-xl sm:rounded-2xl"
            style={{
              background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.9) 100%)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(0, 217, 255, 0.2)',
              boxShadow: '0 0 40px rgba(0, 217, 255, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
            }}
            data-testid="onboarding-modal-content"
          >
            {/* Glowing top border */}
            <div 
              className="absolute top-0 left-0 right-0 h-px"
              style={{
                background: 'linear-gradient(90deg, transparent, #00D9FF, #A855F7, #10B981, transparent)',
              }}
            />

            <div className="p-4 sm:p-6 md:p-8">
              {/* Header */}
              <div className="text-center mb-5 sm:mb-8">
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <h1 
                    className="text-xl sm:text-2xl md:text-3xl font-bold mb-2 sm:mb-3"
                    style={{ 
                      fontFamily: '"JetBrains Mono", "Roboto Mono", monospace',
                      background: 'linear-gradient(135deg, #00D9FF 0%, #A855F7 50%, #10B981 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      textShadow: '0 0 30px rgba(0, 217, 255, 0.3)',
                    }}
                    data-testid="onboarding-title"
                  >
                    Welcome to SUMMON
                  </h1>
                  <p 
                    className="text-sm sm:text-base md:text-lg"
                    style={{ 
                      fontFamily: '"JetBrains Mono", "Roboto Mono", monospace',
                      color: '#94A3B8',
                    }}
                  >
                    Redefining Perspectives
                  </p>
                </motion.div>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="mt-3 sm:mt-4 text-xs sm:text-sm md:text-base text-slate-400"
                >
                  Our commitment to transparency, integrity, and free expression.
                </motion.p>
              </div>

              {/* Cards */}
              <div className="grid gap-3 sm:gap-4 md:gap-6 mb-5 sm:mb-8">
                {cards.map((card, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + index * 0.1 }}
                    className="relative p-3 sm:p-4 md:p-5 rounded-lg sm:rounded-xl"
                    style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: `1px solid ${card.accentColor}33`,
                      boxShadow: `0 0 20px ${card.accentColor}10`,
                    }}
                    data-testid={`onboarding-card-${index}`}
                  >
                    {/* Card glow accent */}
                    <div 
                      className="absolute top-0 left-4 right-4 h-px"
                      style={{ background: `linear-gradient(90deg, transparent, ${card.accentColor}66, transparent)` }}
                    />

                    <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
                      <div 
                        className="flex-shrink-0 p-1.5 sm:p-2 rounded-md sm:rounded-lg"
                        style={{ 
                          background: `${card.accentColor}15`,
                          border: `1px solid ${card.accentColor}33`,
                        }}
                      >
                        {card.icon}
                      </div>
                      <div className="flex-1">
                        <h3 
                          className="text-sm sm:text-base md:text-lg font-semibold mb-1 sm:mb-2"
                          style={{ 
                            fontFamily: '"JetBrains Mono", "Roboto Mono", monospace',
                            color: card.accentColor,
                          }}
                        >
                          {card.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                          {card.description}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Legal Disclaimer */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
                className="text-[10px] sm:text-xs text-slate-500 text-center mb-4 sm:mb-6 px-2 sm:px-4"
                data-testid="onboarding-disclaimer"
              >
                <span className="font-semibold">Disclaimer:</span> SUMMON is an independent AI research project. 
                Responses are generated via synthetic reasoning and may contain probabilistic inferences. 
                These are not factual quotes but are intended for analytical purposes. By entering, you agree to these terms.
              </motion.p>

              {/* CTA Button */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="text-center"
              >
                <button
                  onClick={handleComplete}
                  onMouseEnter={() => setIsHovered(true)}
                  onMouseLeave={() => setIsHovered(false)}
                  className="relative w-full sm:w-auto px-5 sm:px-8 py-3 sm:py-4 rounded-lg font-semibold text-xs sm:text-sm md:text-base transition-all duration-300"
                  style={{
                    fontFamily: '"JetBrains Mono", "Roboto Mono", monospace',
                    background: isHovered 
                      ? 'linear-gradient(135deg, #00D9FF 0%, #A855F7 100%)' 
                      : 'linear-gradient(135deg, #00B8D9 0%, #8B5CF6 100%)',
                    color: '#FFFFFF',
                    boxShadow: isHovered 
                      ? '0 0 30px rgba(0, 217, 255, 0.5), 0 0 60px rgba(168, 85, 247, 0.3)' 
                      : '0 0 20px rgba(0, 217, 255, 0.3)',
                    transform: isHovered ? 'scale(1.02)' : 'scale(1)',
                  }}
                  data-testid="onboarding-cta-button"
                >
                  {/* 8-bit pixel border animation on hover */}
                  {isHovered && (
                    <motion.div
                      className="absolute inset-0 rounded-lg pointer-events-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      style={{
                        background: 'transparent',
                        border: '2px dashed rgba(255, 255, 255, 0.5)',
                      }}
                    />
                  )}
                  <span className="relative z-10">I Understand & Start Exploring</span>
                </button>
              </motion.div>
            </div>

            {/* Glowing bottom border */}
            <div 
              className="absolute bottom-0 left-0 right-0 h-px"
              style={{
                background: 'linear-gradient(90deg, transparent, #10B981, #A855F7, #00D9FF, transparent)',
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default OnboardingModal;
