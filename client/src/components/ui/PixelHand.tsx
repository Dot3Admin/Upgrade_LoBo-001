import { useCallback, useRef } from 'react';

interface PixelHandProps {
  className?: string;
  modeHint?: 'PERSPECTIVES' | 'PROVOKER' | 'FALLBACK';
  onClick?: () => void;
  onLongPress?: () => void;
  longPressDelay?: number;
  disabled?: boolean;
}

export const PixelHand = ({ 
  className = "",
  modeHint,
  onClick,
  onLongPress,
  longPressDelay = 500,
  disabled = false,
}: PixelHandProps) => {
  const pressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearTimer = useCallback(() => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const handlePressStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (disabled) return;
    
    isLongPressRef.current = false;
    
    const pos = 'touches' in e 
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
      : { x: e.clientX, y: e.clientY };
    startPosRef.current = pos;

    if (onLongPress) {
      pressTimerRef.current = setTimeout(() => {
        isLongPressRef.current = true;
        onLongPress();
      }, longPressDelay);
    }
  }, [disabled, onLongPress, longPressDelay]);

  const handlePressEnd = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    clearTimer();
    
    if (disabled) return;
    
    if (!isLongPressRef.current && onClick) {
      onClick();
    }
    
    isLongPressRef.current = false;
    startPosRef.current = null;
  }, [disabled, onClick, clearTimer]);

  const handlePressMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!startPosRef.current) return;
    
    const currentPos = 'touches' in e
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
      : { x: e.clientX, y: e.clientY };
    
    const distance = Math.sqrt(
      Math.pow(currentPos.x - startPosRef.current.x, 2) +
      Math.pow(currentPos.y - startPosRef.current.y, 2)
    );
    
    if (distance > 10) {
      clearTimer();
    }
  }, [clearTimer]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (onLongPress && !disabled) {
      onLongPress();
    }
  }, [onLongPress, disabled]);

  const getBorderColor = () => {
    if (disabled) return 'border-slate-600';
    switch (modeHint) {
      case 'PERSPECTIVES':
        return 'border-cyan-500/50';
      case 'PROVOKER':
        return 'border-amber-500/50';
      case 'FALLBACK':
        return 'border-slate-500/50';
      default:
        return 'border-amber-500/30';
    }
  };

  return (
    <div 
      className={`pixel-hand-container cursor-pointer select-none ${className}`}
      onMouseDown={handlePressStart}
      onMouseUp={handlePressEnd}
      onMouseLeave={() => { clearTimer(); startPosRef.current = null; }}
      onMouseMove={handlePressMove}
      onTouchStart={handlePressStart}
      onTouchEnd={handlePressEnd}
      onTouchMove={handlePressMove}
      onContextMenu={handleContextMenu}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`w-full h-full ${!disabled ? 'animate-pixel-wave' : 'opacity-50'}`}
      >
        <g id="pixel-hand-art">
          <rect x="8" y="4" width="2" height="2" fill="black" />
          <rect x="12" y="2" width="2" height="2" fill="black" />
          <rect x="16" y="4" width="2" height="2" fill="black" />
          <rect x="6" y="6" width="2" height="10" fill="black" />
          <rect x="18" y="6" width="2" height="8" fill="black" />
          <rect x="8" y="16" width="10" height="2" fill="black" />
          <rect x="10" y="14" width="2" height="2" fill="black" />
          
          <rect x="8" y="6" width="4" height="8" fill="#FFDCB1" />
          <rect x="12" y="4" width="4" height="10" fill="#FFDCB1" />
          <rect x="16" y="6" width="2" height="8" fill="#FFDCB1" />
          <rect x="8" y="14" width="2" height="2" fill="#FFDCB1" />
          <rect x="12" y="14" width="4" height="2" fill="#FFDCB1" />
        </g>
      </svg>
      
      <style>{`
        @keyframes pixel-wave {
          0%, 100% { transform: rotate(0deg) translateY(0); }
          25% { transform: rotate(-10deg) translateY(-2px); }
          75% { transform: rotate(10deg) translateY(-2px); }
        }
        .animate-pixel-wave {
          animation: pixel-wave 1s steps(4, end) infinite;
          transform-origin: bottom center;
        }
      `}</style>
    </div>
  );
};
