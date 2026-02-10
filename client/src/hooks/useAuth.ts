import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import type { User } from "@shared/schema";

const SKIP_AUTH_PREFIXES = ["/share"];
function shouldSkipAuth(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname;
  return SKIP_AUTH_PREFIXES.some(prefix => p.startsWith(prefix));
}

export function useAuth() {
  const skip = shouldSkipAuth();
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !skip,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  return {
    user,
    isLoading: skip ? false : isLoading,
    isAuthenticated: !!user,
  };
}
