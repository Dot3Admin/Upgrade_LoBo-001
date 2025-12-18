import type { Request } from "express";
import crypto from "crypto";
import { db } from "../db";
import { geoCache, geoDailyUsage } from "@shared/schema";
import { eq, and, gt, sql } from "drizzle-orm";

// ============================================================
// 🌍 Geo Resolver v3 - ipapi.co based (no geoip-lite)
// ============================================================
// CF헤더 → 메모리캐시 → DB캐시 → ipapi.co → self-reported → unknown

export type GeoSource = "cf" | "ipapi" | "self" | "unknown" | "quota_guard";
export type GeoConfidence = "high" | "medium" | "low";

export interface ClientHints {
  timezone?: string;
  lang?: string;
  selectedCountry?: string;
}

export interface GeoResult {
  ipHash: string;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  latitude: number | null;
  longitude: number | null;
  org: string | null;
  asn: string | null;
  lang: string | null;
  geoSource: GeoSource;
  geoConfidence: GeoConfidence;
  confidence: number;
  isDatacenter: boolean;
  geoMeta: Record<string, unknown>;
}

// Environment config with defaults
const GEO_HASH_SALT = process.env.GEO_HASH_SALT || "default_geo_salt_change_me";
const IPAPI_BASE_URL = process.env.IPAPI_BASE_URL || "https://ipapi.co";
const IPAPI_DAILY_GUARD = parseInt(process.env.IPAPI_DAILY_GUARD || "900", 10);
const GEO_CACHE_TTL_HOURS = parseInt(process.env.GEO_CACHE_TTL_HOURS || "24", 10);
const IPAPI_KEY = process.env.IPAPI_KEY; // Optional

// Memory cache for fast lookups
const memCache = new Map<string, { value: GeoResult; expiresAt: number }>();

// Private IP ranges
const PRIVATE_IP_RANGES = [
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[01])\./,
  /^192\.168\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
  /^::1$/,
  /^fc00:/,
  /^fe80:/,
  /^::$/,
];

// Datacenter org patterns
const DATACENTER_PATTERNS = [
  "amazon", "aws", "google", "microsoft", "cloudflare", 
  "digitalocean", "ovh", "hetzner", "linode", "vultr",
  "azure", "oracle", "ibm", "alibaba", "tencent"
];

function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP_RANGES.some((regex) => regex.test(ip));
}

function normalizeIp(rawIp: string): string {
  let ip = rawIp.trim();
  if (ip.startsWith("::ffff:")) {
    ip = ip.substring(7);
  }
  const portMatch = ip.match(/^(.+):(\d+)$/);
  if (portMatch && !ip.includes("::")) {
    ip = portMatch[1];
  }
  return ip;
}

function sha256(s: string): string {
  return crypto.createHash("sha256").update(s).digest("hex");
}

function utcDayString(d = new Date()): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function detectDatacenter(org: string | null | undefined): boolean {
  if (!org) return false;
  const lowerOrg = org.toLowerCase();
  return DATACENTER_PATTERNS.some(pattern => lowerOrg.includes(pattern));
}

function confidenceToLevel(confidence: number): GeoConfidence {
  if (confidence >= 80) return "high";
  if (confidence >= 50) return "medium";
  return "low";
}

export function getClientIp(req: Request): string | null {
  const cfConnecting = req.headers["cf-connecting-ip"] as string | undefined;
  if (cfConnecting) {
    const ip = normalizeIp(cfConnecting);
    if (!isPrivateIp(ip)) return ip;
  }

  const forwardedFor = req.headers["x-forwarded-for"] as string | undefined;
  if (forwardedFor) {
    const ips = forwardedFor.split(",").map(s => normalizeIp(s));
    for (const ip of ips) {
      if (!isPrivateIp(ip)) return ip;
    }
  }

  const realIp = req.headers["x-real-ip"] as string | undefined;
  if (realIp) {
    const ip = normalizeIp(realIp);
    if (!isPrivateIp(ip)) return ip;
  }

  const remoteAddress = req.socket?.remoteAddress;
  if (remoteAddress) {
    const ip = normalizeIp(remoteAddress);
    if (!isPrivateIp(ip)) return ip;
  }

  return null;
}

async function canCallIpapiToday(): Promise<boolean> {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    const result = await db
      .select({ ipapiCalls: geoDailyUsage.ipapiCalls })
      .from(geoDailyUsage)
      .where(eq(geoDailyUsage.day, today))
      .limit(1);
    
    const calls = result.length > 0 ? result[0].ipapiCalls : 0;
    return calls < IPAPI_DAILY_GUARD;
  } catch (error) {
    console.error("[GeoResolver] Error checking daily usage:", error);
    return false;
  }
}

async function incrementIpapiUsage(): Promise<void> {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    await db
      .insert(geoDailyUsage)
      .values({
        day: today,
        ipapiCalls: 1,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: geoDailyUsage.day,
        set: {
          ipapiCalls: sql`${geoDailyUsage.ipapiCalls} + 1`,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error("[GeoResolver] Error incrementing usage:", error);
  }
}

async function callIpapi(ip: string, ipHash: string): Promise<GeoResult> {
  const geoMeta: Record<string, unknown> = { provider: "ipapi.co", ip_partial: ip.substring(0, 8) + "..." };
  
  try {
    const url = `${IPAPI_BASE_URL}/${encodeURIComponent(ip)}/json/`;
    const headers: Record<string, string> = { Accept: "application/json" };
    
    if (IPAPI_KEY) {
      headers["Authorization"] = `Bearer ${IPAPI_KEY}`;
    }
    
    const response = await fetch(url, { 
      headers,
      signal: AbortSignal.timeout(5000), // 5s timeout
    });
    
    if (!response.ok) {
      geoMeta.error = `HTTP ${response.status}`;
      return {
        ipHash,
        country: null,
        region: null,
        city: null,
        timezone: null,
        latitude: null,
        longitude: null,
        org: null,
        asn: null,
        lang: null,
        geoSource: "unknown",
        geoConfidence: "low",
        confidence: 10,
        isDatacenter: false,
        geoMeta,
      };
    }
    
    const data = await response.json() as Record<string, unknown>;
    geoMeta.rawResponse = { country: data.country_code, city: data.city, org: data.org };
    
    const org = (data.org || data.organization || data.org_name) as string | undefined;
    const isDatacenter = detectDatacenter(org || null);
    
    return {
      ipHash,
      country: (data.country_code || data.country) as string || null,
      region: (data.region || data.region_code) as string || null,
      city: data.city as string || null,
      timezone: data.timezone as string || null,
      latitude: data.latitude ? Number(data.latitude) : null,
      longitude: data.longitude ? Number(data.longitude) : null,
      org: org || null,
      asn: data.asn as string || null,
      lang: null,
      geoSource: "ipapi",
      geoConfidence: "high",
      confidence: 85,
      isDatacenter,
      geoMeta,
    };
  } catch (error) {
    geoMeta.error = error instanceof Error ? error.message : "Unknown error";
    console.error("[GeoResolver] ipapi.co call failed:", error);
    
    return {
      ipHash,
      country: null,
      region: null,
      city: null,
      timezone: null,
      latitude: null,
      longitude: null,
      org: null,
      asn: null,
      lang: null,
      geoSource: "unknown",
      geoConfidence: "low",
      confidence: 10,
      isDatacenter: false,
      geoMeta,
    };
  }
}

async function getFromDbCache(cacheKey: string): Promise<GeoResult | null> {
  try {
    const result = await db
      .select()
      .from(geoCache)
      .where(and(
        eq(geoCache.cacheKey, cacheKey),
        gt(geoCache.expiresAt, new Date())
      ))
      .limit(1);
    
    if (result.length === 0) return null;
    
    const row = result[0];
    return {
      ipHash: row.ipHash,
      country: row.country,
      region: row.region,
      city: row.city,
      timezone: row.timezone,
      latitude: row.latitude ? Number(row.latitude) : null,
      longitude: row.longitude ? Number(row.longitude) : null,
      org: row.org,
      asn: row.asn,
      lang: null,
      geoSource: row.geoSource as GeoSource,
      geoConfidence: confidenceToLevel(row.confidence),
      confidence: row.confidence,
      isDatacenter: row.isDatacenter,
      geoMeta: { fromCache: "db" },
    };
  } catch (error) {
    console.error("[GeoResolver] DB cache read error:", error);
    return null;
  }
}

async function saveToDbCache(cacheKey: string, ipHash: string, day: Date, geo: GeoResult): Promise<void> {
  try {
    const expiresAt = new Date(Date.now() + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000);
    
    await db
      .insert(geoCache)
      .values({
        cacheKey,
        ipHash,
        day,
        country: geo.country,
        region: geo.region,
        city: geo.city,
        timezone: geo.timezone,
        latitude: geo.latitude?.toString() || null,
        longitude: geo.longitude?.toString() || null,
        org: geo.org,
        asn: geo.asn,
        geoSource: geo.geoSource,
        confidence: geo.confidence,
        isDatacenter: geo.isDatacenter,
        createdAt: new Date(),
        expiresAt,
      })
      .onConflictDoUpdate({
        target: geoCache.cacheKey,
        set: {
          country: geo.country,
          region: geo.region,
          city: geo.city,
          timezone: geo.timezone,
          latitude: geo.latitude?.toString() || null,
          longitude: geo.longitude?.toString() || null,
          org: geo.org,
          asn: geo.asn,
          geoSource: geo.geoSource,
          confidence: geo.confidence,
          isDatacenter: geo.isDatacenter,
          expiresAt,
        },
      });
  } catch (error) {
    console.error("[GeoResolver] DB cache write error:", error);
  }
}

function readCloudflareHeaders(req: Request): {
  country: string | null;
  region: string | null;
  city: string | null;
  found: boolean;
} {
  const cfCountry = (req.headers["cf-ipcountry"] as string)?.toUpperCase();
  const cfCity = req.headers["cf-ipcity"] as string | undefined;
  const cfRegion = (req.headers["cf-region"] || req.headers["cf-region-code"]) as string | undefined;

  if (cfCountry && cfCountry !== "XX" && cfCountry !== "T1") {
    return {
      country: cfCountry,
      region: cfRegion || null,
      city: cfCity || null,
      found: true,
    };
  }
  return { country: null, region: null, city: null, found: false };
}

export async function resolveGeo(req: Request, hints: ClientHints = {}): Promise<GeoResult> {
  const geoMeta: Record<string, unknown> = {};
  const now = Date.now();
  
  // Get IP and create hash
  const ip = getClientIp(req) || "0.0.0.0";
  const ipHash = sha256(ip + GEO_HASH_SALT);
  const dayStr = utcDayString();
  const cacheKey = `${ipHash}:${dayStr}`;
  const dayDate = new Date();
  dayDate.setUTCHours(0, 0, 0, 0);
  
  geoMeta.ipHashPrefix = ipHash.substring(0, 8);
  geoMeta.cfConnectingIp = req.headers["cf-connecting-ip"] || null;
  geoMeta.xForwardedFor = req.headers["x-forwarded-for"] || null;

  // 1. Check memory cache
  const memCached = memCache.get(cacheKey);
  if (memCached && memCached.expiresAt > now) {
    geoMeta.resolvedBy = "memory_cache";
    return { ...memCached.value, geoMeta };
  }

  // 2. Try Cloudflare headers first
  const cfGeo = readCloudflareHeaders(req);
  geoMeta.cfHeaders = {
    country: req.headers["cf-ipcountry"] || null,
    city: req.headers["cf-ipcity"] || null,
    region: req.headers["cf-region"] || req.headers["cf-region-code"] || null,
  };

  if (cfGeo.found) {
    const result: GeoResult = {
      ipHash,
      country: cfGeo.country,
      region: cfGeo.region,
      city: cfGeo.city,
      timezone: hints.timezone || null,
      latitude: null,
      longitude: null,
      org: null,
      asn: null,
      lang: hints.lang || null,
      geoSource: "cf",
      geoConfidence: cfGeo.city ? "high" : "medium",
      confidence: 90,
      isDatacenter: false,
      geoMeta: { ...geoMeta, resolvedBy: "cloudflare" },
    };
    
    // Save to caches
    memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
    await saveToDbCache(cacheKey, ipHash, dayDate, result);
    
    return result;
  }

  // 3. Check DB cache
  const dbCached = await getFromDbCache(cacheKey);
  if (dbCached) {
    geoMeta.resolvedBy = "db_cache";
    memCache.set(cacheKey, { value: dbCached, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
    return { ...dbCached, geoMeta };
  }

  // 4. Try ipapi.co (with daily guard)
  if (ip !== "0.0.0.0" && !isPrivateIp(ip)) {
    const canCall = await canCallIpapiToday();
    
    if (canCall) {
      const ipapiResult = await callIpapi(ip, ipHash);
      await incrementIpapiUsage();
      
      geoMeta.resolvedBy = "ipapi.co";
      const result = { ...ipapiResult, lang: hints.lang || null, geoMeta: { ...geoMeta, ...ipapiResult.geoMeta } };
      
      // Save to caches
      memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
      await saveToDbCache(cacheKey, ipHash, dayDate, result);
      
      return result;
    } else {
      geoMeta.quotaExceeded = true;
    }
  }

  // 5. Fallback to self-reported hints or quota_guard
  const geoSource: GeoSource = hints.selectedCountry ? "self" : (geoMeta.quotaExceeded ? "quota_guard" : "unknown");
  const confidence = hints.selectedCountry ? 30 : 10;
  
  const result: GeoResult = {
    ipHash,
    country: hints.selectedCountry || null,
    region: null,
    city: null,
    timezone: hints.timezone || null,
    latitude: null,
    longitude: null,
    org: null,
    asn: null,
    lang: hints.lang || null,
    geoSource,
    geoConfidence: "low",
    confidence,
    isDatacenter: false,
    geoMeta: { ...geoMeta, resolvedBy: geoSource },
  };
  
  // Save to caches (shorter TTL for self-reported)
  const ttl = geoSource === "self" ? 12 * 60 * 60 * 1000 : GEO_CACHE_TTL_HOURS * 60 * 60 * 1000;
  memCache.set(cacheKey, { value: result, expiresAt: now + ttl });
  await saveToDbCache(cacheKey, ipHash, dayDate, result);
  
  return result;
}

// Legacy compatibility functions
export function geoRank(source: GeoSource, confidence: GeoConfidence): number {
  const sourceRank: Record<GeoSource, number> = {
    cf: 4,
    ipapi: 3,
    self: 2,
    quota_guard: 1,
    unknown: 0,
  };
  const confidenceRank: Record<GeoConfidence, number> = {
    high: 3,
    medium: 2,
    low: 1,
  };
  return sourceRank[source] * 10 + confidenceRank[confidence];
}

export function shouldUpgradeSessionGeo(
  newSource: GeoSource,
  newConfidence: GeoConfidence,
  oldSource: GeoSource,
  oldConfidence: GeoConfidence
): boolean {
  return geoRank(newSource, newConfidence) > geoRank(oldSource, oldConfidence);
}

// Cleanup old memory cache entries (call periodically)
export function cleanupMemoryCache(): void {
  const now = Date.now();
  for (const [key, entry] of memCache.entries()) {
    if (entry.expiresAt < now) {
      memCache.delete(key);
    }
  }
}

// Cleanup old DB cache entries
export async function cleanupExpiredDbCache(): Promise<number> {
  try {
    const result = await db
      .delete(geoCache)
      .where(sql`${geoCache.expiresAt} < NOW()`)
      .returning({ cacheKey: geoCache.cacheKey });
    
    return result.length;
  } catch (error) {
    console.error("[GeoResolver] Error cleaning up expired cache:", error);
    return 0;
  }
}
