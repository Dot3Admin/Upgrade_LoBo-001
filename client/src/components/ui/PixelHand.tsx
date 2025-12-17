export const PixelHand = ({ className = "" }: { className?: string }) => {
  return (
    <div className={`pixel-hand-container ${className}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full animate-pixel-wave"
      >
        {/* 픽셀 아트 손 모양 (검은 테두리 + 살구색 채움) */}
        <g id="pixel-hand-art">
          {/* 그림자/테두리 (Black) */}
          <rect x="8" y="4" width="2" height="2" fill="black" />
          <rect x="12" y="2" width="2" height="2" fill="black" />
          <rect x="16" y="4" width="2" height="2" fill="black" />
          <rect x="6" y="6" width="2" height="10" fill="black" />
          <rect x="18" y="6" width="2" height="8" fill="black" />
          <rect x="8" y="16" width="10" height="2" fill="black" />
          <rect x="10" y="14" width="2" height="2" fill="black" />
          
          {/* 손바닥 (Skin Color - #FFDCB1) */}
          <rect x="8" y="6" width="4" height="8" fill="#FFDCB1" />
          <rect x="12" y="4" width="4" height="10" fill="#FFDCB1" />
          <rect x="16" y="6" width="2" height="8" fill="#FFDCB1" />
          <rect x="8" y="14" width="2" height="2" fill="#FFDCB1" />
          <rect x="12" y="14" width="4" height="2" fill="#FFDCB1" />
        </g>
      </svg>
      
      {/* 애니메이션 스타일 정의 */}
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
