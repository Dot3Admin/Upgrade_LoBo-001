import type { Request, Response, NextFunction } from "express";
import { resolveGeo, getClientIp, type GeoResult } from "../analytics/geoResolver";
import { UAParser } from "ua-parser-js";

export interface LLMAnalyticsContext {
  visitorId: string | null;
  sessionId: string | null;
  ipHash: string | null; // 🎯 V405: IP 해시 (관리자 제외 필터링용)
  ipCountry: string | null;
  ipCity: string | null;
  ipRegion: string | null;
  geoSource: string | null;
  geoConfidence: number;
  deviceType: string | null;
  browser: string | null;
  os: string | null;
  clientIp: string | null;
}

declare global {
  namespace Express {
    interface Request {
      llmAnalytics?: LLMAnalyticsContext;
    }
  }
}

function getDeviceType(uaResult: UAParser.IResult): string {
  const deviceType = uaResult.device?.type;
  if (deviceType === "mobile") return "mobile";
  if (deviceType === "tablet") return "tablet";
  return "desktop";
}

export async function llmAnalyticsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const visitorId = (req.headers["x-visitor-id"] as string) || 
                      (req.cookies?.["visitor_id"] as string) || 
                      null;
    const sessionId = (req.headers["x-session-id"] as string) || 
                      (req.cookies?.["session_id"] as string) || 
                      null;
    
    const userAgent = req.headers["user-agent"] || "";
    const parser = new UAParser(userAgent);
    const uaResult = parser.getResult();
    
    const cachedCountry = req.headers["x-cached-country"] as string | undefined;
    const cachedCity = req.headers["x-cached-city"] as string | undefined;
    
    // 🎯 V407-FIX: 유효하지 않은 캐시 값 필터링
    // XX, Unknown, 빈 문자열 등은 신뢰하지 않고 서버에서 강제 재해석
    const invalidCountryCodes = ['XX', 'Unknown', '', 'null', 'undefined'];
    const isValidCachedCountry = cachedCountry && 
                                  !invalidCountryCodes.includes(cachedCountry) && 
                                  cachedCountry.length === 2;
    
    const hints = {
      timezone: req.headers["x-timezone"] as string | undefined,
      lang: req.headers["accept-language"]?.split(",")[0] || undefined,
      selectedCountry: isValidCachedCountry ? cachedCountry : req.headers["x-selected-country"] as string | undefined,
      // 🎯 V407: 로케일 정보도 hints에 포함
      locale: req.headers["accept-language"]?.split(",")[0]?.split(";")[0] || undefined,
    };
    
    let geoData: GeoResult | null = null;
    
    if (isValidCachedCountry) {
      console.log("[LLM Analytics] Using cached geo from client:", cachedCountry, cachedCity || "");
      geoData = {
        ipHash: "",
        country: cachedCountry,
        region: null,
        city: cachedCity || null,
        timezone: hints.timezone || null,
        latitude: null,
        longitude: null,
        org: null,
        asn: null,
        lang: hints.lang || null,
        geoSource: "self",
        geoConfidence: "medium",
        confidence: 70,
        isDatacenter: false,
        isEstimated: false,
        geoMeta: { resolvedBy: "client_cache" },
      };
    } else {
      // 🎯 V407-FIX: 캐시가 유효하지 않으면 서버에서 강제 Geo-IP 재해석
      if (cachedCountry && !isValidCachedCountry) {
        console.log("[LLM Analytics] Invalid cached country, forcing server geo resolution:", cachedCountry);
      }
      try {
        geoData = await resolveGeo(req, hints);
      } catch (geoError) {
        console.warn("[LLM Analytics] Geo resolution failed:", geoError);
      }
    }
    
    req.llmAnalytics = {
      visitorId,
      sessionId,
      ipHash: geoData?.ipHash || null, // 🎯 V405: IP 해시 추가
      ipCountry: geoData?.country || null,
      ipCity: geoData?.city || null,
      ipRegion: geoData?.region || null,
      geoSource: geoData?.geoSource || null,
      geoConfidence: geoData?.confidence || 0,
      deviceType: getDeviceType(uaResult),
      browser: uaResult.browser?.name || null,
      os: uaResult.os?.name || null,
      clientIp: getClientIp(req),
    };
    
    next();
  } catch (error) {
    console.error("[LLM Analytics Middleware] Error:", error);
    req.llmAnalytics = {
      visitorId: null,
      sessionId: null,
      ipHash: null,
      ipCountry: null,
      ipCity: null,
      ipRegion: null,
      geoSource: null,
      geoConfidence: 0,
      deviceType: null,
      browser: null,
      os: null,
      clientIp: null,
    };
    next();
  }
}

export function extractLLMAnalytics(req: Request): LLMAnalyticsContext {
  return req.llmAnalytics || {
    visitorId: null,
    sessionId: null,
    ipHash: null,
    ipCountry: null,
    ipCity: null,
    ipRegion: null,
    geoSource: null,
    geoConfidence: 0,
    deviceType: null,
    browser: null,
    os: null,
    clientIp: null,
  };
}
