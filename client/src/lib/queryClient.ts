import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { getGeoHeaders } from "@/utils/geoCache";

function isGuestEmbedPath(): boolean {
  const path = window.location.pathname;
  return path.startsWith('/callnask/') || path.startsWith('/embed/') || path.includes('/embed');
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // 🛡️ Task 1: 게스트/임베드 모드에서 401은 무시하고 경고만 출력
    if (res.status === 401 && isGuestEmbedPath()) {
      console.warn("[AUTH] 401 ignored for guest/embed", { 
        path: window.location.pathname, 
        url: res.url,
        isGuestEmbedPath: true 
      });
      // 상태 리셋하지 않고 조용히 null 반환 대신 빈 객체 반환
      // throw하지 않음으로써 전역 에러 핸들러 방지
      return;
    }
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const geoHeaders = getGeoHeaders();
  const headers: Record<string, string> = {
    ...geoHeaders,
    ...(data ? { "Content-Type": "application/json" } : {}),
  };
  
  const res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const geoHeaders = getGeoHeaders();
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
      headers: geoHeaders,
    });

    // 🛡️ Task 1: 게스트/임베드 모드에서 401은 항상 null 반환 (상태 리셋 방지)
    if (res.status === 401) {
      if (isGuestEmbedPath()) {
        console.warn("[AUTH] 401 ignored for guest/embed (queryFn)", { 
          path: window.location.pathname, 
          queryKey: queryKey[0],
          isGuestEmbedPath: true 
        });
        return null;
      }
      if (unauthorizedBehavior === "returnNull") {
        return null;
      }
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: true,  // 윈도우 포커스 시 새로고침 활성화
      refetchOnMount: true,        // 마운트 시 새로고침 활성화  
      refetchOnReconnect: true,    // 재연결 시 새로고침 활성화
      staleTime: 30 * 1000,        // 30초로 단축하여 더 자주 새로고침
      gcTime: 5 * 60 * 1000,       // 5분으로 단축
      retry: (failureCount, error: any) => {
        // Don't retry on 401/403 errors
        if (error?.message?.includes('401') || error?.message?.includes('403')) {
          return false;
        }
        return failureCount < 2;
      },
    },
    mutations: {
      retry: 0,
    },
  },
});
