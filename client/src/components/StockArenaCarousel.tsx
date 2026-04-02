import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Shield, AlertTriangle } from 'lucide-react';

interface ArenaCard {
  id: number | string;
  title: string;
  vsQuestion: string;
  sideA: string;
  sideB: string;
  heatScore: number;
  isVerified: boolean;
  originalUrl?: string;
}

interface StockArenaCarouselProps {
  cards: ArenaCard[];
  onCardClick: (card: ArenaCard) => void;
  isLoading?: boolean;
}

function getHeatDisplay(heatScore: number): string {
  if (heatScore >= 80) return '🔥🔥🔥';
  if (heatScore >= 50) return '🔥🔥';
  if (heatScore >= 20) return '🔥';
  return '';
}

export function StockArenaCarousel({ cards, onCardClick, isLoading }: StockArenaCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const scrollAmount = scrollRef.current.clientWidth * 0.8;
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
    setTimeout(checkScroll, 300);
  };

  if (isLoading) {
    return (
      <div className="relative">
        <div className="flex gap-4 overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex-shrink-0 w-[320px] h-[200px] bg-slate-800/50 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!cards || cards.length === 0) {
    return (
      <div className="bg-slate-800/30 rounded-2xl p-8 text-center">
        <span className="text-4xl mb-4 block">🏟️</span>
        <p className="text-slate-400 font-medium">오늘의 투기장 준비 중...</p>
      </div>
    );
  }

  return (
    <div className="relative group">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-2xl">🏟️</span>
        <h2 className="text-xl font-bold text-white">Stock Arena</h2>
        <span className="text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded-full">
          LIVE {cards.length}
        </span>
      </div>

      <div className="relative">
        {canScrollLeft && (
          <button
            onClick={() => scroll('left')}
            className="absolute -left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-slate-900/90 border border-slate-700 rounded-full flex items-center justify-center text-white hover:bg-slate-800 transition-colors shadow-lg opacity-0 group-hover:opacity-100"
            data-testid="arena-scroll-left"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex gap-4 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {cards.map((card, index) => (
            <motion.button
              key={card.id}
              onClick={() => onCardClick(card)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ scale: 1.02, y: -4 }}
              whileTap={{ scale: 0.98 }}
              className="flex-shrink-0 w-[320px] snap-start text-left rounded-2xl overflow-hidden border-2 border-slate-700 hover:border-cyan-500/50 transition-all duration-300 group/card"
              style={{
                background: `linear-gradient(135deg, 
                  rgba(220, 38, 38, 0.15) 0%, 
                  rgba(30, 41, 59, 0.9) 50%, 
                  rgba(34, 197, 94, 0.15) 100%
                )`
              }}
              data-testid={`arena-card-${card.id}`}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 via-transparent to-green-500/5 opacity-0 group-hover/card:opacity-100 transition-opacity" />

              <div className="p-4 space-y-3 relative z-10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {card.isVerified ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-green-500/20 text-green-400 border border-green-500/30">
                        <Shield className="w-3 h-3" />
                        검증됨
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                        <AlertTriangle className="w-3 h-3" />
                        미확인
                      </span>
                    )}
                  </div>
                  {getHeatDisplay(card.heatScore) && (
                    <span className="text-sm" data-testid={`arena-heat-${card.id}`}>
                      {getHeatDisplay(card.heatScore)}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-white leading-tight line-clamp-2">
                  {card.title}
                </h3>

                <div className="flex items-center gap-2">
                  <span className="px-2 py-1 text-xs font-bold bg-red-500/30 text-red-300 rounded border border-red-500/40">
                    {card.sideA}
                  </span>
                  <span className="text-xs text-slate-500 font-bold">VS</span>
                  <span className="px-2 py-1 text-xs font-bold bg-green-500/30 text-green-300 rounded border border-green-500/40">
                    {card.sideB}
                  </span>
                </div>

                <p className="text-xs text-slate-400 line-clamp-1">
                  {card.vsQuestion}
                </p>

                <div className="pt-2 border-t border-slate-700/50 flex items-center justify-between">
                  <span className="text-xs text-cyan-400 font-medium">입장하기 →</span>
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        {canScrollRight && cards.length > 2 && (
          <button
            onClick={() => scroll('right')}
            className="absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-slate-900/90 border border-slate-700 rounded-full flex items-center justify-center text-white hover:bg-slate-800 transition-colors shadow-lg opacity-0 group-hover:opacity-100"
            data-testid="arena-scroll-right"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

export type { ArenaCard };
