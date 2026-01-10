const GEO_CACHE_KEY = "mydelu_geo_cache";
const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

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

    console.log("[Location] Loaded from Cache:", data.country);
    return data;
  } catch {
    return null;
  }
}

export function setCachedGeo(country: string, city?: string, source: "api" | "timezone" = "api"): void {
  try {
    const data: GeoCache = {
      country,
      city,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      cachedAt: Date.now(),
      source,
    };
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(data));
    console.log("[Location] Cached:", country, { city, source });
  } catch {
  }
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
