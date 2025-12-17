import { useState, useCallback, useMemo, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ChaosResponse, SourceTier, OpeningBriefing } from '../types/news';
import { calcHeat, clamp } from '../types/news';

interface ChatMessage {
  id: string;
  role: 'user' | 'chaos';
  content: string;
  chaosResponse?: ChaosResponse;
  timestamp: Date;
}

interface UseChaosChat {
  messages: ChatMessage[];
  heatLevel: number;
  turnCount: number;
  isLoading: boolean;
  openingBriefing: OpeningBriefing | null;
  sendMessage: (question: string) => Promise<void>;
  resetChat: () => void;
}

interface UseChaosParams {
  storyKey: string;
  newsTitle: string;
  newsContent?: string;
  isVerified: boolean;
  languageCode?: string;
}

export function useChaosChat({
  storyKey,
  newsTitle,
  newsContent,
  isVerified,
  languageCode = 'ko'
}: UseChaosParams): UseChaosChat {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [heatLevel, setHeatLevel] = useState(0);
  const [turnCount, setTurnCount] = useState(0);
  const [openingBriefing, setOpeningBriefing] = useState<OpeningBriefing | null>(null);
  
  const sourceTier: SourceTier = isVerified ? 'verified_cluster' : 'unverified_buzz';
  
  // [🔥 v3.5 Fix] Reset chat when storyKey changes (switching to different news card)
  useEffect(() => {
    setMessages([]);
    setHeatLevel(0);
    setTurnCount(0);
    setOpeningBriefing(null);
  }, [storyKey]);
  
  const chaosMutation = useMutation({
    mutationFn: async (question: string): Promise<ChaosResponse> => {
      const response = await fetch('/api/news/chaos-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newsTitle,
          newsContent: newsContent || newsTitle,
          userQuestion: question,
          turnCount: turnCount + 1,
          previousHeat: heatLevel,
          isVerified,
          languageCode
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to get chaos response');
      }
      
      const data = await response.json();
      return data as ChaosResponse;
    },
    onSuccess: (data, question) => {
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: question,
        timestamp: new Date()
      };
      
      const chaosMessage: ChatMessage = {
        id: `chaos-${Date.now()}`,
        role: 'chaos',
        content: data.mainResponse.text,
        chaosResponse: data,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, userMessage, chaosMessage]);
      setHeatLevel(data.heatLevel);
      setTurnCount(prev => clamp(prev + 1, 1, 10));
      
      // Capture opening briefing from first response
      if (data.openingBriefing && !openingBriefing) {
        setOpeningBriefing(data.openingBriefing);
      }
    }
  });
  
  const sendMessage = useCallback(async (question: string) => {
    if (!question.trim() || chaosMutation.isPending) return;
    await chaosMutation.mutateAsync(question);
  }, [chaosMutation]);
  
  const resetChat = useCallback(() => {
    setMessages([]);
    setHeatLevel(0);
    setTurnCount(0);
    setOpeningBriefing(null);
  }, []);
  
  return {
    messages,
    heatLevel,
    turnCount,
    isLoading: chaosMutation.isPending,
    openingBriefing,
    sendMessage,
    resetChat
  };
}

export function generateStoryKey(storyId?: string | number, originalLink?: string): string {
  if (storyId) return `story-${storyId}`;
  if (originalLink) {
    let hash = 0;
    for (let i = 0; i < originalLink.length; i++) {
      const char = originalLink.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `link-${Math.abs(hash).toString(36)}`;
  }
  return `temp-${Date.now()}`;
}
