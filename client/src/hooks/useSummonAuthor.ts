import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

const SUMMON_UUID_KEY = 'summon_author_uuid_v2';
const LEGACY_KEYS = ['summon_user_id', 'summon_author_uuid'];

const isBrowser = typeof window !== 'undefined';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidUUID(uuid: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid);
}

function extractUUID(value: string | null): string | null {
  if (!value) return null;
  
  if (isValidUUID(value)) {
    return value;
  }
  
  try {
    const parsed = JSON.parse(value);
    if (typeof parsed === 'string' && isValidUUID(parsed)) {
      return parsed;
    }
    if (parsed && typeof parsed.uuid === 'string' && isValidUUID(parsed.uuid)) {
      return parsed.uuid;
    }
  } catch {}
  
  const match = value.match(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
  if (match) {
    return match[0];
  }
  
  return null;
}

function migrateFromLegacyKeys(): string | null {
  if (!isBrowser) return null;
  
  for (const legacyKey of LEGACY_KEYS) {
    const legacyValue = localStorage.getItem(legacyKey);
    const uuid = extractUUID(legacyValue);
    if (uuid) {
      return uuid;
    }
  }
  return null;
}

export interface SummonAuthor {
  id: number;
  uuid: string;
  nickname: string | null;
  totalWorks: number;
  totalViews: number;
  totalLikes: number;
  followerCount: number;
  followingCount: number;
  bio: string | null;
  profileImageUrl: string | null;
  createdAt: string;
  lastActiveAt: string;
}

export function useSummonAuthor() {
  const queryClient = useQueryClient();
  const [authorUuid, setAuthorUuid] = useState<string | null>(null);

  useEffect(() => {
    if (!isBrowser) return;
    
    const storedValue = localStorage.getItem(SUMMON_UUID_KEY);
    console.log('[SUMMON v2.0] Stored value:', SUMMON_UUID_KEY, '=', storedValue);
    
    let uuid = extractUUID(storedValue);
    console.log('[SUMMON v2.0] Extracted UUID:', uuid);
    
    if (!uuid) {
      console.log('[SUMMON v2.0] Checking legacy keys...');
      for (const key of LEGACY_KEYS) {
        const legacyValue = localStorage.getItem(key);
        console.log('[SUMMON v2.0] Legacy key:', key, '=', legacyValue);
      }
      uuid = migrateFromLegacyKeys();
      console.log('[SUMMON v2.0] Migrated UUID:', uuid);
      if (uuid) {
        localStorage.setItem(SUMMON_UUID_KEY, uuid);
        console.log('[SUMMON v2.0] Saved migrated UUID to new key');
      }
    }
    
    if (!uuid) {
      uuid = generateUUID();
      localStorage.setItem(SUMMON_UUID_KEY, uuid);
      console.log('[SUMMON v2.0] Generated new UUID:', uuid);
    }
    
    console.log('[SUMMON v2.0] Final UUID:', uuid);
    setAuthorUuid(uuid);
  }, []);

  const authorQueryUrl = authorUuid ? `/api/summon/author/${authorUuid}` : null;
  
  const { data: author, isLoading, error, refetch, isFetched } = useQuery<SummonAuthor | null>({
    queryKey: ['summon-author', authorUuid],
    queryFn: async () => {
      if (!authorQueryUrl) return null;
      const res = await fetch(authorQueryUrl, { credentials: 'include' });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`Failed to fetch author: ${res.status}`);
      }
      return res.json();
    },
    enabled: !!authorQueryUrl,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const registerMutation = useMutation({
    mutationFn: async () => {
      if (!authorUuid) throw new Error('No UUID available');
      return apiRequest('POST', '/api/summon/author/register', { uuid: authorUuid });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['summon-author', authorUuid] });
    },
  });

  const setNicknameMutation = useMutation({
    mutationFn: async (nickname: string) => {
      if (!authorUuid) throw new Error('No UUID available');
      return apiRequest('POST', '/api/summon/author/nickname', { uuid: authorUuid, nickname });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['summon-author', authorUuid] });
    },
  });

  const checkNicknameMutation = useMutation({
    mutationFn: async (nickname: string) => {
      const res = await apiRequest('POST', '/api/summon/author/check-nickname', { nickname });
      return res.json();
    },
  });

  useEffect(() => {
    if (authorUuid && author === null && isFetched && !isLoading && !registerMutation.isPending) {
      console.log('[SUMMON v2.0] Auto-registering new author');
      registerMutation.mutate();
    }
  }, [authorUuid, author, isFetched, isLoading, registerMutation.isPending]);

  const setNickname = useCallback(async (nickname: string): Promise<{ success: boolean; error?: string }> => {
    if (!nickname || nickname.length < 2) {
      return { success: false, error: '필명은 최소 2자 이상이어야 합니다.' };
    }
    if (nickname.length > 20) {
      return { success: false, error: '필명은 최대 20자까지 가능합니다.' };
    }
    try {
      await setNicknameMutation.mutateAsync(nickname);
      return { success: true };
    } catch (err: any) {
      const message = err?.message || '닉네임 설정에 실패했습니다.';
      return { success: false, error: message };
    }
  }, [setNicknameMutation]);

  const checkNicknameAvailable = useCallback(async (nickname: string): Promise<boolean> => {
    if (!nickname || nickname.length < 2) return false;
    try {
      const result = await checkNicknameMutation.mutateAsync(nickname);
      return result.available;
    } catch {
      return false;
    }
  }, [checkNicknameMutation]);

  return {
    authorUuid,
    author,
    isLoading,
    hasNickname: !!author?.nickname,
    nickname: author?.nickname || null,
    setNickname,
    checkNicknameAvailable,
    isSettingNickname: setNicknameMutation.isPending,
    isCheckingNickname: checkNicknameMutation.isPending,
    refetch,
  };
}

export function getStoredAuthorUuid(): string | null {
  if (!isBrowser) return null;
  return extractUUID(localStorage.getItem(SUMMON_UUID_KEY)) || migrateFromLegacyKeys();
}

export function ensureAuthorUuid(): string {
  if (!isBrowser) {
    return generateUUID();
  }
  
  let uuid = extractUUID(localStorage.getItem(SUMMON_UUID_KEY));
  
  if (!uuid) {
    uuid = migrateFromLegacyKeys();
    if (uuid) {
      localStorage.setItem(SUMMON_UUID_KEY, uuid);
    }
  }
  
  if (!uuid) {
    uuid = generateUUID();
    localStorage.setItem(SUMMON_UUID_KEY, uuid);
  }
  
  return uuid;
}
