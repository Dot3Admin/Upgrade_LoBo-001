/**
 * Step 16: Teaser Carousel Component
 * 
 * 첫 턴 종료 후 채팅창 내부에 가로 스크롤 카드로 삽입
 * 4개의 분석 노드가 직접 화자가 되어 도발적인 한 마디를 던짐
 */

import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface TeaserCard {
  node_id: 'time' | 'compare' | 'fact' | 'future';
  icon: string;
  name: string;
  text: string;
  color: string;
}

interface TeaserCarouselProps {
  cards: TeaserCard[];
  isVisible: boolean;
  onCardClick: (card: TeaserCard) => void;
}

export function TeaserCarousel({ cards, isVisible, onCardClick }: TeaserCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll);
      return () => el.removeEventListener('scroll', checkScroll);
    }
  }, [cards]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 200;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  if (!isVisible || cards.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="relative my-3 mx-2"
        data-testid="teaser-carousel"
      >
        {/* 좌우 스크롤 버튼 */}
        {canScrollLeft && (
          <button
            onClick={() => scroll('left')}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center bg-slate-800/90 rounded-full border border-slate-600 shadow-lg hover:bg-slate-700 transition-colors"
            data-testid="teaser-scroll-left"
          >
            <ChevronLeft className="w-4 h-4 text-slate-300" />
          </button>
        )}
        
        {canScrollRight && (
          <button
            onClick={() => scroll('right')}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center bg-slate-800/90 rounded-full border border-slate-600 shadow-lg hover:bg-slate-700 transition-colors"
            data-testid="teaser-scroll-right"
          >
            <ChevronRight className="w-4 h-4 text-slate-300" />
          </button>
        )}

        {/* 카드 컨테이너 */}
        <div
          ref={scrollRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide px-1 py-2"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {cards.map((card, index) => (
            <motion.button
              key={card.node_id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => onCardClick(card)}
              className="flex-shrink-0 flex items-start gap-2 px-3 py-2.5 rounded-xl border backdrop-blur-sm hover:scale-[1.02] transition-all cursor-pointer group"
              style={{
                backgroundColor: `${card.color}15`,
                borderColor: `${card.color}40`,
                scrollSnapAlign: 'start',
                minWidth: '180px',
                maxWidth: '220px'
              }}
              data-testid={`teaser-card-${card.node_id}`}
            >
              {/* 아이콘 + 이름 */}
              <div 
                className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-lg"
                style={{ backgroundColor: `${card.color}25` }}
              >
                {card.icon}
              </div>
              
              {/* 말풍선 텍스트 */}
              <div className="flex-1 text-left">
                <div 
                  className="text-[10px] font-medium mb-0.5 opacity-70"
                  style={{ color: card.color }}
                >
                  {card.name}
                </div>
                <div className="text-sm text-slate-200 leading-snug group-hover:text-white transition-colors">
                  "{card.text}"
                </div>
              </div>
            </motion.button>
          ))}
        </div>
        
        {/* 스크롤 힌트 */}
        <div className="flex justify-center mt-1 gap-1">
          {cards.map((card, index) => (
            <div
              key={index}
              className="w-1.5 h-1.5 rounded-full bg-slate-600"
              style={{ backgroundColor: index === 0 ? card.color : undefined }}
            />
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default TeaserCarousel;
