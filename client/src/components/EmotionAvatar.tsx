import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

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
  groupChatId?: number;
  characterId?: string;
  characterName?: string;
  emotion?: AvatarEmotionType | string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  fallbackIcon?: string;
  autoGenerate?: boolean;
}

const EMOTION_INITIALS_MAP: Record<AvatarEmotionType, string> = {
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
  lg: 'w-12 h-12 text-base',
  xl: 'w-[128px] h-[128px] text-xl'
};

function normalizeCharacterId(name: string): string {
  return name.toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function EmotionAvatar({ 
  agentId = 0,
  groupChatId,
  characterId, 
  characterName,
  emotion = 'neutral',
  size = 'sm',
  className = '',
  fallbackIcon,
  autoGenerate = false
}: EmotionAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationAttempted, setGenerationAttempted] = useState(false);
  const queryClient = useQueryClient();
  
  const normalizedEmotion: AvatarEmotionType = 
    (emotion && ['happy', 'angry', 'sad', 'neutral'].includes(emotion)) 
      ? emotion as AvatarEmotionType 
      : 'neutral';

  const effectiveCharacterId = characterId || (characterName ? normalizeCharacterId(characterName) : undefined);
  
  const effectiveId = groupChatId || agentId;
  const isGroupChat = !!groupChatId;
  const isEnabled = effectiveId > 0;

  const queryUrl = isGroupChat 
    ? `/api/avatars/${effectiveId}?type=groupChat`
    : `/api/avatars/${effectiveId}`;

  const { data: response, isLoading } = useQuery<AvatarsApiResponse>({
    queryKey: ['/api/avatars', effectiveId, isGroupChat ? 'groupChat' : 'agent'],
    queryFn: async () => {
      console.log('[EmotionAvatar] Fetching avatars:', queryUrl);
      const res = await fetch(queryUrl);
      if (!res.ok) throw new Error('Failed to fetch avatars');
      const data = await res.json();
      console.log('[EmotionAvatar] Avatars response:', data);
      return data;
    },
    enabled: isEnabled,
    staleTime: 1000 * 30,
    refetchInterval: (query) => {
      const data = query.state.data;
      const hasNoAvatars = !data?.avatars || data.avatars.length === 0;
      const hasNoMatchingAvatar = data?.avatars && characterName && 
        !data.avatars.some((a: CharacterAvatarResponse) => a.characterName === characterName);
      if (hasNoAvatars || hasNoMatchingAvatar) {
        console.log('[EmotionAvatar] Polling for avatars (none found yet)');
        return 3000;
      }
      return false;
    },
    retry: false
  });

  const avatarUrl = useMemo(() => {
    if (!response?.success || !response?.avatars) return null;
    
    const characterAvatar = response.avatars.find(a => {
      if (effectiveCharacterId && a.characterId === effectiveCharacterId) return true;
      if (characterName && a.characterName === characterName) return true;
      if (!effectiveCharacterId && !characterName) return true;
      return false;
    });
    
    if (!characterAvatar) return null;
    
    return characterAvatar.avatars[normalizedEmotion];
  }, [response, effectiveCharacterId, characterName, normalizedEmotion]);

  useEffect(() => {
    if (autoGenerate && !avatarUrl && !generationAttempted && characterName && effectiveId > 0 && !isGenerating) {
      setIsGenerating(true);
      setGenerationAttempted(true);
      
      const requestBody = isGroupChat 
        ? { groupChatId: effectiveId, characterId: effectiveCharacterId, characterName }
        : { agentId: effectiveId, characterId: effectiveCharacterId, characterName };
      
      apiRequest('POST', '/api/avatars/generate-single', requestBody)
        .then(() => {
          queryClient.invalidateQueries({ 
            queryKey: ['/api/avatars', effectiveId, isGroupChat ? 'groupChat' : 'agent'] 
          });
        })
        .catch((error) => {
          console.error('[EmotionAvatar] Auto-generate failed:', error);
        })
        .finally(() => {
          setIsGenerating(false);
        });
    }
  }, [autoGenerate, avatarUrl, generationAttempted, characterName, effectiveId, effectiveCharacterId, isGenerating, isGroupChat, queryClient]);

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_MAP[size];
  const emotionColorClass = EMOTION_COLOR_MAP[normalizedEmotion];
  
  const getCharacterInitial = useCallback((name?: string) => {
    if (!name) return '?';
    const cleanName = name.replace(/[^\w가-힣]/g, '').trim();
    if (!cleanName) return '?';
    const koreanMatch = cleanName.match(/[가-힣]/);
    if (koreanMatch) return koreanMatch[0];
    return cleanName.charAt(0).toUpperCase();
  }, []);

  if (avatarUrl && !imageError) {
    return (
      <div 
        className={`rounded-lg overflow-hidden border-2 flex-shrink-0 ${emotionColorClass} ${sizeClass} ${className}`}
        data-testid={`emotion-avatar-${normalizedEmotion}`}
      >
        <img 
          src={avatarUrl} 
          alt={`${characterName || 'Character'} - ${normalizedEmotion}`}
          className="w-full h-full object-contain"
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  if (isGenerating || isLoading) {
    return (
      <div 
        className={`rounded-lg border-2 flex items-center justify-center flex-shrink-0 animate-pulse bg-gradient-to-br from-purple-200 to-blue-200 dark:from-purple-800 dark:to-blue-800 ${sizeClass} ${className}`}
        data-testid={`emotion-avatar-generating`}
        title="아바타 생성 중..."
      >
        <span className="text-purple-600 dark:text-purple-300 font-bold">
          {getCharacterInitial(characterName)}
        </span>
      </div>
    );
  }

  if (fallbackIcon) {
    return (
      <div 
        className={`rounded-lg border-2 flex items-center justify-center flex-shrink-0 ${emotionColorClass} ${sizeClass} ${className}`}
        data-testid={`emotion-avatar-fallback-${normalizedEmotion}`}
        title={characterName || '캐릭터'}
      >
        <span>{fallbackIcon}</span>
      </div>
    );
  }

  return (
    <div 
      className={`rounded-lg border-2 flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-800 dark:to-purple-800 border-indigo-300 dark:border-indigo-600 ${sizeClass} ${className}`}
      data-testid={`emotion-avatar-initial-${normalizedEmotion}`}
      title={characterName || '캐릭터'}
    >
      <span className="text-indigo-600 dark:text-indigo-300 font-bold">
        {getCharacterInitial(characterName)}
      </span>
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

  const emoji = EMOTION_INITIALS_MAP[normalizedEmotion];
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

export function extractCharacterNameFromMessage(content: string): string | null {
  const verdictPattern = /^\*\*[^\s\*]+\s+([\w가-힣\s()]+)\*\*/;
  
  const match = content.match(verdictPattern);
  if (match) {
    const name = match[1].trim();
    console.log('[EmotionAvatar] Character name extracted:', name);
    return name;
  }
  
  console.log('[EmotionAvatar] No character name found in:', content.substring(0, 50));
  return null;
}

export function mapEmotionalToneToEmotion(tone: string | null | undefined): AvatarEmotionType {
  if (!tone) return 'neutral';
  
  const toneMap: Record<string, AvatarEmotionType> = {
    '호기심': 'happy',
    '열정': 'happy',
    '기쁨': 'happy',
    '유머러스': 'happy',
    '진지': 'neutral',
    '차분함': 'neutral',
    '중립': 'neutral',
    '분노': 'angry',
    '짜증': 'angry',
    '비판': 'angry',
    '슬픔': 'sad',
    '걱정': 'sad',
    '불안': 'sad',
    'happy': 'happy',
    'angry': 'angry',
    'sad': 'sad',
    'neutral': 'neutral'
  };
  
  return toneMap[tone] || 'neutral';
}
