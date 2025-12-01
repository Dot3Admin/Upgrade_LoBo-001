import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";

// 16가지 감정 타입
export type AvatarEmotionType = 
  | 'neutral' | 'happy' | 'sad' | 'angry' 
  | 'determined' | 'worried' | 'thinking' | 'questioning'
  | 'listening' | 'surprised' | 'shocked' | 'embarrassed'
  | 'flustered' | 'confident' | 'arrogant' | 'tired';

// 모든 16 감정 목록
export const ALL_EMOTIONS: AvatarEmotionType[] = [
  'neutral', 'happy', 'sad', 'angry',
  'determined', 'worried', 'thinking', 'questioning',
  'listening', 'surprised', 'shocked', 'embarrassed',
  'flustered', 'confident', 'arrogant', 'tired'
];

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

// 16감정 이모지 매핑
const EMOTION_INITIALS_MAP: Record<AvatarEmotionType, string> = {
  neutral: '😐',
  happy: '😊',
  sad: '😢',
  angry: '😠',
  determined: '😤',
  worried: '😟',
  thinking: '🤔',
  questioning: '🧐',
  listening: '👂',
  surprised: '😮',
  shocked: '😱',
  embarrassed: '😳',
  flustered: '😰',
  confident: '😏',
  arrogant: '😒',
  tired: '😴'
};

// 16감정 컬러 매핑
const EMOTION_COLOR_MAP: Record<AvatarEmotionType, string> = {
  neutral: 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600',
  happy: 'bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-700',
  sad: 'bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700',
  angry: 'bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700',
  determined: 'bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700',
  worried: 'bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700',
  thinking: 'bg-indigo-100 dark:bg-indigo-900/30 border-indigo-300 dark:border-indigo-700',
  questioning: 'bg-cyan-100 dark:bg-cyan-900/30 border-cyan-300 dark:border-cyan-700',
  listening: 'bg-teal-100 dark:bg-teal-900/30 border-teal-300 dark:border-teal-700',
  surprised: 'bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700',
  shocked: 'bg-rose-100 dark:bg-rose-900/30 border-rose-300 dark:border-rose-700',
  embarrassed: 'bg-pink-100 dark:bg-pink-900/30 border-pink-300 dark:border-pink-700',
  flustered: 'bg-fuchsia-100 dark:bg-fuchsia-900/30 border-fuchsia-300 dark:border-fuchsia-700',
  confident: 'bg-emerald-100 dark:bg-emerald-900/30 border-emerald-300 dark:border-emerald-700',
  arrogant: 'bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-600',
  tired: 'bg-stone-100 dark:bg-stone-800/50 border-stone-300 dark:border-stone-600'
};

// 한글 → 영어 감정 매핑
const EMOTION_KO_EN_MAP: Record<string, AvatarEmotionType> = {
  "기본": "neutral",
  "중립": "neutral",
  "기쁨": "happy",
  "행복": "happy",
  "슬픔": "sad",
  "우울": "sad",
  "화남": "angry",
  "분노": "angry",
  "단호": "determined",
  "결연": "determined",
  "고민": "worried",
  "걱정": "worried",
  "생각중": "thinking",
  "사색": "thinking",
  "물음": "questioning",
  "의문": "questioning",
  "경청": "listening",
  "귀기울임": "listening",
  "놀람": "surprised",
  "놀라움": "surprised",
  "충격": "shocked",
  "경악": "shocked",
  "부끄러움": "embarrassed",
  "수줍음": "embarrassed",
  "당황": "flustered",
  "혼란": "flustered",
  "자신감": "confident",
  "확신": "confident",
  "거만": "arrogant",
  "오만": "arrogant",
  "피곤": "tired",
  "지침": "tired"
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

// 감정 문자열을 AvatarEmotionType으로 변환
function normalizeEmotion(emotion: string | null | undefined): AvatarEmotionType {
  if (!emotion) return 'neutral';
  
  // 이미 영어 감정인 경우
  if (ALL_EMOTIONS.includes(emotion as AvatarEmotionType)) {
    return emotion as AvatarEmotionType;
  }
  
  // 한글 감정 → 영어로 변환
  const koEmotion = EMOTION_KO_EN_MAP[emotion];
  if (koEmotion) return koEmotion;
  
  // 부분 매칭 시도
  const lowerEmotion = emotion.toLowerCase();
  for (const [ko, en] of Object.entries(EMOTION_KO_EN_MAP)) {
    if (emotion.includes(ko) || lowerEmotion.includes(ko)) {
      return en;
    }
  }
  
  return 'neutral';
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
  
  const normalizedEmotion = normalizeEmotion(emotion);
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
    
    // 요청된 감정의 URL 찾기
    const emotionUrl = characterAvatar.avatars[normalizedEmotion];
    
    // 요청된 감정이 없으면 neutral 폴백
    if (!emotionUrl && normalizedEmotion !== 'neutral') {
      return characterAvatar.avatars['neutral'];
    }
    
    return emotionUrl;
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
  const normalizedEmotion = normalizeEmotion(emotion);

  const EMOTION_LABELS: Record<AvatarEmotionType, string> = {
    neutral: '기본',
    happy: '기쁨',
    sad: '슬픔',
    angry: '화남',
    determined: '단호',
    worried: '고민',
    thinking: '생각중',
    questioning: '물음',
    listening: '경청',
    surprised: '놀람',
    shocked: '충격',
    embarrassed: '부끄러움',
    flustered: '당황',
    confident: '자신감',
    arrogant: '거만',
    tired: '피곤'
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
  return normalizeEmotion(tone);
}

// 감정 분석 함수 - 메시지 내용에서 감정 추출
export function analyzeEmotionFromContent(content: string): AvatarEmotionType {
  const lowerContent = content.toLowerCase();
  
  // 키워드 기반 감정 분석
  const emotionKeywords: Record<AvatarEmotionType, string[]> = {
    happy: ['기쁨', '행복', '웃', '좋', '감사', '축하', 'happy', 'joy', 'glad', '^^', ':)', '😊', '😄'],
    sad: ['슬픔', '우울', '아쉽', '안타깝', '눈물', 'sad', 'sorry', '😢', '😭'],
    angry: ['화', '분노', '열받', '짜증', '빡', 'angry', 'mad', 'furious', '😠', '😡'],
    determined: ['단호', '결연', '반드시', '꼭', '의지', 'determined', 'resolute'],
    worried: ['걱정', '고민', '불안', '염려', 'worried', 'anxious', 'concerned'],
    thinking: ['생각', '고려', '검토', '분석', 'think', 'consider', '🤔'],
    questioning: ['왜', '어떻게', '무엇', '?', 'why', 'how', 'what', '🧐'],
    listening: ['듣', '경청', '이해', 'listen', 'understand'],
    surprised: ['놀라', '깜짝', '세상에', 'surprised', 'wow', '😮'],
    shocked: ['충격', '경악', '믿을 수 없', 'shocked', 'unbelievable', '😱'],
    embarrassed: ['부끄', '창피', '쑥스', 'embarrassed', 'shy', '😳'],
    flustered: ['당황', '혼란', '어쩔', 'flustered', 'confused', '😰'],
    confident: ['자신', '확신', '당연', 'confident', 'sure', '😏'],
    arrogant: ['거만', '오만', '잘난', 'arrogant', '😒'],
    tired: ['피곤', '지침', '힘들', 'tired', 'exhausted', '😴'],
    neutral: []
  };
  
  for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
    for (const keyword of keywords) {
      if (lowerContent.includes(keyword)) {
        return emotion as AvatarEmotionType;
      }
    }
  }
  
  return 'neutral';
}
