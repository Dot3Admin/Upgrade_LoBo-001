import type { Request, Response, NextFunction } from "express";
import { resolveGeo, getClientIp, type GeoResult } from "../analytics/geoResolver";
import { UAParser } from "ua-parser-js";

export interface LLMAnalyticsContext {
  visitorId: string | null;
  sessionId: string | null;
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
    
    const hints = {
      timezone: req.headers["x-timezone"] as string | undefined,
      lang: req.headers["accept-language"]?.split(",")[0] || undefined,
      selectedCountry: req.headers["x-selected-country"] as string | undefined,
    };
    
    let geoData: GeoResult | null = null;
    try {
      geoData = await resolveGeo(req, hints);
    } catch (geoError) {
      console.warn("[LLM Analytics] Geo resolution failed:", geoError);
    }
    
    req.llmAnalytics = {
      visitorId,
      sessionId,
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
