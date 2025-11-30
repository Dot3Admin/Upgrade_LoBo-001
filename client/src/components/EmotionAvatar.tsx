import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

export type AvatarEmotionType = 'happy' | 'angry' | 'sad' | 'neutral';

interface CharacterAvatarResponse {
  characterId: string;
  characterName: string;
  avatars: Record<AvatarEmotionType, string | null>;
}

interface AvatarsApiResponse {
  success: boolean;
  avatars: CharacterAvatarResponse[];
}

interface EmotionAvatarProps {
  agentId?: number;
  characterId?: string;
  emotion?: AvatarEmotionType | string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  fallbackIcon?: string;
}

const EMOTION_EMOJI_MAP: Record<AvatarEmotionType, string> = {
  happy: '😊',
  angry: '😠',
  sad: '😢',
  neutral: '😐'
};

const EMOTION_COLOR_MAP: Record<AvatarEmotionType, string> = {
  happy: 'bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-700',
  angry: 'bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700',
  sad: 'bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700',
  neutral: 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600'
};

const SIZE_MAP = {
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-sm',
  lg: 'w-12 h-12 text-base'
};

export function EmotionAvatar({ 
  agentId, 
  characterId, 
  emotion = 'neutral',
  size = 'sm',
  className = '',
  fallbackIcon
}: EmotionAvatarProps) {
  const [imageError, setImageError] = useState(false);
  
  const normalizedEmotion: AvatarEmotionType = 
    (emotion && ['happy', 'angry', 'sad', 'neutral'].includes(emotion)) 
      ? emotion as AvatarEmotionType 
      : 'neutral';

  const { data: response } = useQuery<AvatarsApiResponse>({
    queryKey: ['/api/avatars', agentId],
    enabled: !!agentId,
    staleTime: 1000 * 60 * 5,
    retry: false
  });

  const avatarUrl = useMemo(() => {
    if (!response?.success || !response?.avatars) return null;
    
    const characterAvatar = response.avatars.find(
      a => characterId ? a.characterId === characterId : true
    );
    
    if (!characterAvatar) return null;
    
    return characterAvatar.avatars[normalizedEmotion];
  }, [response, characterId, normalizedEmotion]);

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_MAP[size];
  const emotionColorClass = EMOTION_COLOR_MAP[normalizedEmotion];
  const emoji = fallbackIcon || EMOTION_EMOJI_MAP[normalizedEmotion];

  if (avatarUrl && !imageError) {
    return (
      <div 
        className={`rounded-full overflow-hidden border-2 flex-shrink-0 ${emotionColorClass} ${sizeClass} ${className}`}
        data-testid={`emotion-avatar-${normalizedEmotion}`}
      >
        <img 
          src={avatarUrl} 
          alt={`${normalizedEmotion} emotion`}
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  return (
    <div 
      className={`rounded-full border-2 flex items-center justify-center flex-shrink-0 ${emotionColorClass} ${sizeClass} ${className}`}
      data-testid={`emotion-avatar-fallback-${normalizedEmotion}`}
      title={`감정: ${normalizedEmotion}`}
    >
      <span>{emoji}</span>
    </div>
  );
}

export function EmotionBadge({ 
  emotion = 'neutral',
  showLabel = true
}: { 
  emotion?: AvatarEmotionType | string | null;
  showLabel?: boolean;
}) {
  const normalizedEmotion: AvatarEmotionType = 
    (emotion && ['happy', 'angry', 'sad', 'neutral'].includes(emotion)) 
      ? emotion as AvatarEmotionType 
      : 'neutral';

  const EMOTION_LABELS: Record<AvatarEmotionType, string> = {
    happy: '기쁨',
    angry: '분노',
    sad: '슬픔',
    neutral: '평온'
  };

  const emoji = EMOTION_EMOJI_MAP[normalizedEmotion];
  const label = EMOTION_LABELS[normalizedEmotion];
  const colorClass = EMOTION_COLOR_MAP[normalizedEmotion];

  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border ${colorClass}`}
      data-testid={`emotion-badge-${normalizedEmotion}`}
    >
      <span>{emoji}</span>
      {showLabel && <span className="text-gray-700 dark:text-gray-300">{label}</span>}
    </span>
  );
}
