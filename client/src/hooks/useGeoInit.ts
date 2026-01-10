import { useEffect, useRef } from "react";
import { getCachedGeo, setCachedGeo, isGeoResolvedThisSession, markGeoResolvedThisSession, getTimezone } from "@/utils/geoCache";

interface GeoInitResponse {
  country: string | null;
  city: string | null;
  region: string | null;
  source: string;
  confidence: number;
}

export function useGeoInit(): void {
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    const initGeo = async () => {
      const cached = getCachedGeo();
      if (cached) {
        console.log("[Location] Loaded from Cache:", cached.country);
        markGeoResolvedThisSession();
        return;
      }

      if (isGeoResolvedThisSession()) {
        console.log("[Location] Already resolved this session");
        return;
      }

      try {
        const timezone = getTimezone();
        const response = await fetch("/api/geo/init", {
          headers: {
            "x-timezone": timezone,
          },
        });

        if (!response.ok) {
          console.warn("[Location] Geo init failed:", response.status);
          markGeoResolvedThisSession();
          return;
        }

        const data: GeoInitResponse = await response.json();

        if (data.country) {
          setCachedGeo(data.country, data.city || undefined, "api");
          console.log("[Location] Initialized:", data.country, data.city || "");
        } else {
          console.log("[Location] No country detected");
          markGeoResolvedThisSession();
        }
      } catch (error) {
        console.warn("[Location] Geo init error:", error);
        markGeoResolvedThisSession();
      }
    };

    initGeo();
  }, []);
}
