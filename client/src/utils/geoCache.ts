const GEO_CACHE_KEY = "mydelu_geo_cache";
const GEO_SESSION_KEY = "mydelu_geo_session";
const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

let geoResolvedThisSession = false;

interface GeoCache {
  country: string;
  city?: string;
  timezone?: string;
  cachedAt: number;
  source: "api" | "timezone";
}

export function getCachedGeo(): GeoCache | null {
  try {
    const cached = localStorage.getItem(GEO_CACHE_KEY);
    if (!cached) return null;

    const data = JSON.parse(cached) as GeoCache;
    const now = Date.now();

    if (now - data.cachedAt > GEO_CACHE_TTL_MS) {
      localStorage.removeItem(GEO_CACHE_KEY);
      console.log("[Location] Cache expired, cleared");
      return null;
    }

    // 🎯 V405-FIX: 캐시된 값이 유효하지 않으면 무시하고 삭제
    const invalidCountryCodes = ['XX', 'Unknown', '', 'null', 'undefined'];
    if (invalidCountryCodes.includes(data.country)) {
      localStorage.removeItem(GEO_CACHE_KEY);
      console.log("[Location] Cleared invalid cached country:", data.country);
      return null;
    }

    console.log("[Location] Loaded from Cache:", data.country);
    return data;
  } catch {
    return null;
  }
}

export function setCachedGeo(country: string, city?: string, source: "api" | "timezone" = "api"): void {
  try {
    // 🎯 V405-FIX: 유효하지 않은 국가 코드는 캐싱하지 않음
    // 'XX', 'Unknown', 빈 문자열 등은 캐싱하면 잘못된 위치 정보가 반복 사용됨
    const invalidCountryCodes = ['XX', 'Unknown', '', 'null', 'undefined'];
    if (invalidCountryCodes.includes(country)) {
      console.log("[Location] Skipped caching invalid country code:", country);
      return;
    }
    
    const data: GeoCache = {
      country,
      city,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      cachedAt: Date.now(),
      source,
    };
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(data));
    geoResolvedThisSession = true;
    try {
      sessionStorage.setItem(GEO_SESSION_KEY, "1");
    } catch {}
    console.log("[Location] Cached:", country, { city, source });
  } catch {
  }
}

export function isGeoResolvedThisSession(): boolean {
  if (geoResolvedThisSession) return true;
  try {
    return sessionStorage.getItem(GEO_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function markGeoResolvedThisSession(): void {
  geoResolvedThisSession = true;
  try {
    sessionStorage.setItem(GEO_SESSION_KEY, "1");
  } catch {}
}

export function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
}

export function getGeoHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const cached = getCachedGeo();
  const timezone = getTimezone();

  if (cached) {
    headers["x-cached-country"] = cached.country;
    if (cached.city) {
      headers["x-cached-city"] = cached.city;
    }
  }

  if (timezone) {
    headers["x-timezone"] = timezone;
  }

  return headers;
}

export function clearGeoCache(): void {
  try {
    localStorage.removeItem(GEO_CACHE_KEY);
  } catch {
  }
}
