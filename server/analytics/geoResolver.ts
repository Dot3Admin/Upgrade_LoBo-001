import type { Request } from "express";
import crypto from "crypto";
import { db } from "../db";
import { geoCache, geoDailyUsage } from "@shared/schema";
import { eq, and, gt, sql } from "drizzle-orm";

// ============================================================
// 🌍 Geo Resolver v3 - ipapi.co based (no geoip-lite)
// ============================================================
// CF헤더 → 메모리캐시 → DB캐시 → ipapi.co → self-reported → unknown

export type GeoSource = "cf" | "ipapi" | "self" | "unknown" | "quota_guard" | "estimated";
export type GeoConfidence = "high" | "medium" | "low";

// V403: Enhanced client hints from frontend
export interface IntlInfo {
  locale?: string;
  calendar?: string;
  timeZone?: string;
  numberingSystem?: string;
}

export interface DeviceHints {
  maxTouchPoints?: number;
  platform?: string;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

export interface ClientHints {
  timezone?: string;
  lang?: string;
  selectedCountry?: string;
  // V403: Enhanced hints
  intl?: IntlInfo;
  deviceHints?: DeviceHints;
  locale?: string;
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
  isEstimated: boolean; // V403: true if country derived from fallback mapping
  geoMeta: Record<string, unknown>;
}

// Environment config with defaults
const GEO_HASH_SALT = process.env.GEO_HASH_SALT || "default_geo_salt_change_me";
const IPAPI_BASE_URL = process.env.IPAPI_BASE_URL || "https://ipapi.co";
const IPAPI_DAILY_GUARD = parseInt(process.env.IPAPI_DAILY_GUARD || "900", 10);
const GEO_CACHE_TTL_HOURS = parseInt(process.env.GEO_CACHE_TTL_HOURS || "24", 10);
const IPAPI_KEY = process.env.IPAPI_KEY; // Optional
const GEO_DEBUG = process.env.GEO_DEBUG === "true"; // Enable debug logging

// Timezone to country mapping for fallback (comprehensive global coverage)
const TIMEZONE_COUNTRY_MAP: Record<string, string> = {
  // Asia - East Asia
  "Asia/Seoul": "KR",
  "Asia/Tokyo": "JP",
  "Asia/Shanghai": "CN",
  "Asia/Chongqing": "CN",
  "Asia/Harbin": "CN",
  "Asia/Urumqi": "CN",
  "Asia/Hong_Kong": "HK",
  "Asia/Macau": "MO",
  "Asia/Taipei": "TW",
  "Asia/Ulaanbaatar": "MN",
  // Asia - Southeast Asia
  "Asia/Singapore": "SG",
  "Asia/Bangkok": "TH",
  "Asia/Jakarta": "ID",
  "Asia/Makassar": "ID",
  "Asia/Jayapura": "ID",
  "Asia/Manila": "PH",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Kuching": "MY",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Saigon": "VN",
  "Asia/Hanoi": "VN",
  "Asia/Phnom_Penh": "KH",
  "Asia/Vientiane": "LA",
  "Asia/Yangon": "MM",
  "Asia/Rangoon": "MM",
  "Asia/Brunei": "BN",
  // Asia - South Asia
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Mumbai": "IN",
  "Asia/Chennai": "IN",
  "Asia/Delhi": "IN",
  "Asia/Dhaka": "BD",
  "Asia/Karachi": "PK",
  "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP",
  "Asia/Thimphu": "BT",
  // Asia - Central/West Asia
  "Asia/Almaty": "KZ",
  "Asia/Tashkent": "UZ",
  "Asia/Bishkek": "KG",
  "Asia/Dushanbe": "TJ",
  "Asia/Ashgabat": "TM",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Asia/Jerusalem": "IL",
  "Asia/Tel_Aviv": "IL",
  "Asia/Amman": "JO",
  "Asia/Beirut": "LB",
  "Asia/Damascus": "SY",
  "Asia/Baghdad": "IQ",
  "Asia/Tehran": "IR",
  "Asia/Kuwait": "KW",
  "Asia/Qatar": "QA",
  "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM",
  "Asia/Baku": "AZ",
  "Asia/Tbilisi": "GE",
  "Asia/Yerevan": "AM",
  // Americas - USA
  "America/New_York": "US",
  "America/Los_Angeles": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Phoenix": "US",
  "America/Detroit": "US",
  "America/Indianapolis": "US",
  "America/Boise": "US",
  "America/Anchorage": "US",
  "America/Honolulu": "US",
  "America/Juneau": "US",
  "Pacific/Honolulu": "US",
  // Americas - Canada
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Montreal": "CA",
  "America/Edmonton": "CA",
  "America/Winnipeg": "CA",
  "America/Halifax": "CA",
  "America/Calgary": "CA",
  // Americas - Latin America
  "America/Sao_Paulo": "BR",
  "America/Rio_Branco": "BR",
  "America/Manaus": "BR",
  "America/Bahia": "BR",
  "America/Fortaleza": "BR",
  "America/Recife": "BR",
  "America/Belem": "BR",
  "America/Cuiaba": "BR",
  "America/Porto_Velho": "BR",
  "America/Mexico_City": "MX",
  "America/Cancun": "MX",
  "America/Tijuana": "MX",
  "America/Monterrey": "MX",
  "America/Merida": "MX",
  "America/Santiago": "CL",
  "America/Punta_Arenas": "CL",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Argentina/Cordoba": "AR",
  "America/Buenos_Aires": "AR",
  "America/Cordoba": "AR",
  "America/Lima": "PE",
  "America/Bogota": "CO",
  "America/Caracas": "VE",
  "America/La_Paz": "BO",
  "America/Montevideo": "UY",
  "America/Asuncion": "PY",
  "America/Guayaquil": "EC",
  "America/Panama": "PA",
  "America/Costa_Rica": "CR",
  "America/Guatemala": "GT",
  "America/El_Salvador": "SV",
  "America/Managua": "NI",
  "America/Tegucigalpa": "HN",
  "America/Santo_Domingo": "DO",
  "America/Havana": "CU",
  "America/Port-au-Prince": "HT",
  "America/Jamaica": "JM",
  // Europe - Western
  "Europe/London": "GB",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Rome": "IT",
  "Europe/Madrid": "ES",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Dublin": "IE",
  "Europe/Lisbon": "PT",
  "Europe/Luxembourg": "LU",
  "Europe/Monaco": "MC",
  // Europe - Northern
  "Europe/Stockholm": "SE",
  "Europe/Copenhagen": "DK",
  "Europe/Oslo": "NO",
  "Europe/Helsinki": "FI",
  "Europe/Tallinn": "EE",
  "Europe/Riga": "LV",
  "Europe/Vilnius": "LT",
  "Atlantic/Reykjavik": "IS",
  // Europe - Eastern
  "Europe/Moscow": "RU",
  "Europe/Warsaw": "PL",
  "Europe/Bucharest": "RO",
  "Europe/Budapest": "HU",
  "Europe/Prague": "CZ",
  "Europe/Sofia": "BG",
  "Europe/Athens": "GR",
  "Europe/Kiev": "UA",
  "Europe/Kyiv": "UA",
  "Europe/Minsk": "BY",
  "Europe/Belgrade": "RS",
  "Europe/Zagreb": "HR",
  "Europe/Ljubljana": "SI",
  "Europe/Sarajevo": "BA",
  "Europe/Skopje": "MK",
  "Europe/Bratislava": "SK",
  "Europe/Chisinau": "MD",
  "Europe/Podgorica": "ME",
  "Europe/Tirana": "AL",
  "Europe/Istanbul": "TR",
  // Oceania
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Australia/Perth": "AU",
  "Australia/Brisbane": "AU",
  "Australia/Adelaide": "AU",
  "Australia/Darwin": "AU",
  "Australia/Hobart": "AU",
  "Australia/Canberra": "AU",
  "Pacific/Auckland": "NZ",
  "Pacific/Wellington": "NZ",
  "Pacific/Fiji": "FJ",
  "Pacific/Guam": "GU",
  "Pacific/Tahiti": "PF",
  // Africa
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Africa/Casablanca": "MA",
  "Africa/Algiers": "DZ",
  "Africa/Tunis": "TN",
  "Africa/Accra": "GH",
  "Africa/Addis_Ababa": "ET",
  "Africa/Dar_es_Salaam": "TZ",
  "Africa/Kampala": "UG",
  "Africa/Khartoum": "SD",
  "Africa/Kinshasa": "CD",
  "Africa/Luanda": "AO",
  "Africa/Maputo": "MZ",
  // Middle East (already in Asia section)
  // 🎯 V407-FIX: UTC/GMT는 특정 국가에 매핑하지 않음 (XX 대신 null 반환)
  // 이전: "UTC": "XX" 로 매핑하면 Unknown으로 처리됨
  // 현재: UTC/GMT를 제외하면 로케일 기반 추정으로 넘어감
};

// Priority countries for enhanced logging
const PRIORITY_COUNTRIES = ["CL", "PH", "BR", "KR", "JP", "US"];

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

function geoLog(source: string, message: string, data?: Record<string, unknown>): void {
  if (GEO_DEBUG) {
    console.log(`[Location] ${source}: ${message}`, data || "");
  }
}

function logPriorityCountry(country: string, city: string | null, action: string): void {
  if (PRIORITY_COUNTRIES.includes(country)) {
    const countryNames: Record<string, string> = {
      CL: "Chile", PH: "Philippines", BR: "Brazil", 
      KR: "Korea", JP: "Japan", US: "USA"
    };
    const name = countryNames[country] || country;
    console.log(`[Location] ${name} User Detected - ${action}`, { country, city: city || "Unknown" });
  }
}

function getCountryFromTimezone(timezone: string | undefined): string | null {
  if (!timezone) return null;
  return TIMEZONE_COUNTRY_MAP[timezone] || null;
}

async function callIpApiCom(ip: string, ipHash: string): Promise<GeoResult | null> {
  const geoMeta: Record<string, unknown> = { provider: "ip-api.com" };
  
  try {
    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,country,countryCode,region,regionName,city,timezone,org,as,query`;
    
    const response = await fetch(url, { 
      signal: AbortSignal.timeout(3000),
    });
    
    if (!response.ok) {
      geoMeta.error = `HTTP ${response.status}`;
      return null;
    }
    
    const data = await response.json() as Record<string, unknown>;
    
    if (data.status === "fail") {
      geoMeta.error = data.message;
      return null;
    }
    
    geoMeta.rawResponse = { country: data.countryCode, city: data.city, org: data.org };
    
    const org = data.org as string | undefined;
    const isDatacenter = detectDatacenter(org || null);
    
    geoLog("API Called (ip-api.com)", data.countryCode as string || "Unknown", { city: data.city });
    
    return {
      ipHash,
      country: data.countryCode as string || null,
      region: (data.regionName || data.region) as string || null,
      city: data.city as string || null,
      timezone: data.timezone as string || null,
      latitude: null,
      longitude: null,
      org: org || null,
      asn: data.as as string || null,
      lang: null,
      geoSource: "ipapi",
      geoConfidence: "high",
      confidence: 80,
      isDatacenter,
      isEstimated: false,
      geoMeta,
    };
  } catch (error) {
    geoMeta.error = error instanceof Error ? error.message : "Unknown error";
    console.warn("[GeoResolver] ip-api.com call failed:", error);
    return null;
  }
}

// ============================================================
// V403: Enhanced Country Estimation from Timezone + Locale + Language
// ============================================================

interface CountryEstimation {
  country: string;
  confidence: number;
  method: string;
}

// Locale prefix to country mapping (high confidence single-country locales)
// V403: Priority countries (CL, PH, BR, KR, JP, US) must have complete coverage
const LOCALE_COUNTRY_MAP: Record<string, string> = {
  // Priority countries - CL, PH, BR, KR, JP, US
  'ko': 'KR', 'ko-KR': 'KR',
  'ja': 'JP', 'ja-JP': 'JP',
  'pt-BR': 'BR', 'pt': 'BR', // Portuguese defaults to Brazil
  'es-CL': 'CL',
  'fil': 'PH', 'tl': 'PH', 'fil-PH': 'PH', 'en-PH': 'PH',
  'en-US': 'US', 'en': 'US', // English defaults to US
  // Other Asian countries
  'zh-TW': 'TW', 'zh-HK': 'HK', 'zh-CN': 'CN', 'zh-SG': 'SG', 'zh': 'CN',
  'th': 'TH', 'th-TH': 'TH',
  'vi': 'VN', 'vi-VN': 'VN',
  'id': 'ID', 'id-ID': 'ID',
  'ms': 'MY', 'ms-MY': 'MY',
  // Latin America
  'es-MX': 'MX', 'es-AR': 'AR', 'es-CO': 'CO', 'es-PE': 'PE', 'es-VE': 'VE',
  'pt-PT': 'PT',
  // Europe
  'de-DE': 'DE', 'de-AT': 'AT', 'de-CH': 'CH', 'de': 'DE',
  'fr-FR': 'FR', 'fr-CA': 'CA', 'fr-BE': 'BE', 'fr-CH': 'CH', 'fr': 'FR',
  'it': 'IT', 'it-IT': 'IT',
  'nl': 'NL', 'nl-NL': 'NL', 'nl-BE': 'BE',
  'pl': 'PL', 'pl-PL': 'PL',
  'ru': 'RU', 'ru-RU': 'RU',
  'uk': 'UA', 'uk-UA': 'UA',
  'tr': 'TR', 'tr-TR': 'TR',
  'sv': 'SE', 'sv-SE': 'SE',
  'da': 'DK', 'da-DK': 'DK',
  'no': 'NO', 'nb': 'NO', 'nn': 'NO',
  'fi': 'FI', 'fi-FI': 'FI',
  'el': 'GR', 'el-GR': 'GR',
  'cs': 'CZ', 'cs-CZ': 'CZ',
  'hu': 'HU', 'hu-HU': 'HU',
  'ro': 'RO', 'ro-RO': 'RO',
  // Middle East
  'ar-SA': 'SA', 'ar-AE': 'AE', 'ar-EG': 'EG',
  'he': 'IL', 'he-IL': 'IL',
  // South Asia
  'hi': 'IN', 'hi-IN': 'IN',
  'bn': 'BD', 'bn-BD': 'BD', 'bn-IN': 'IN',
  'ta': 'IN', 'te': 'IN',
  // English variants
  'en-GB': 'GB', 'en-AU': 'AU', 'en-CA': 'CA', 'en-NZ': 'NZ', 'en-IN': 'IN',
};

// Timezone prefix patterns for multi-timezone countries
const TIMEZONE_LOCALE_BOOST: Record<string, Record<string, number>> = {
  'America/': { 'en-US': 10, 'es-MX': 8, 'pt-BR': 8, 'es-': 5 },
  'Asia/': { 'ko': 15, 'ja': 15, 'zh': 10, 'th': 10, 'vi': 10, 'id': 10 },
  'Europe/': { 'de': 10, 'fr': 10, 'it': 10, 'es': 8, 'pl': 10, 'ru': 8 },
};

function estimateCountryFromHints(hints: ClientHints): CountryEstimation | null {
  const timezone = hints.timezone || hints.intl?.timeZone;
  const locale = hints.locale || hints.intl?.locale;
  const lang = hints.lang;
  
  if (!timezone && !locale && !lang) return null;
  
  let bestMatch: CountryEstimation | null = null;
  
  // 1. Try exact locale match first (highest confidence)
  if (locale) {
    const normalizedLocale = locale.replace('_', '-');
    
    // Exact match
    if (LOCALE_COUNTRY_MAP[normalizedLocale]) {
      const country = LOCALE_COUNTRY_MAP[normalizedLocale];
      bestMatch = { country, confidence: 70, method: 'locale_exact' };
    }
    // Language prefix match
    else {
      const langPrefix = normalizedLocale.split('-')[0];
      if (LOCALE_COUNTRY_MAP[langPrefix]) {
        bestMatch = { country: LOCALE_COUNTRY_MAP[langPrefix], confidence: 55, method: 'locale_prefix' };
      }
    }
  }
  
  // 2. Combine with timezone for higher confidence
  // 🎯 V405-FIX: UTC/GMT 타임존은 비특정적이므로 국가 추정에서 제외
  // 이 경우 로케일 기반 추정을 우선 사용
  const nonSpecificTimezones = ['UTC', 'GMT', 'Etc/UTC', 'Etc/GMT'];
  const isNonSpecificTimezone = timezone && nonSpecificTimezones.includes(timezone);
  
  if (timezone && !isNonSpecificTimezone) {
    const tzCountry = TIMEZONE_COUNTRY_MAP[timezone];
    
    if (tzCountry && tzCountry !== 'XX') {
      // If locale matches timezone country, boost confidence
      if (bestMatch && bestMatch.country === tzCountry) {
        bestMatch.confidence = Math.min(85, bestMatch.confidence + 20);
        bestMatch.method = 'timezone_locale_match';
      } 
      // If no locale match, use timezone alone
      else if (!bestMatch) {
        bestMatch = { country: tzCountry, confidence: 50, method: 'timezone_only' };
      }
      // If locale and timezone disagree, prefer timezone for unique timezones
      else {
        const uniqueTzCountries = ['JP', 'KR', 'IL', 'TH', 'VN', 'PH', 'NZ'];
        if (uniqueTzCountries.includes(tzCountry)) {
          bestMatch = { country: tzCountry, confidence: 65, method: 'timezone_unique' };
        }
      }
    }
  }
  
  // 🎯 V405-FIX: UTC 타임존이지만 로케일이 있으면 로케일 결과 사용 (기존 bestMatch 유지)
  // 로케일이 없고 UTC인 경우에만 null 반환 (이후 단계에서 Unknown 처리)
  
  // 3. Fall back to lang if no better match
  if (!bestMatch && lang) {
    const langPrefix = lang.split('-')[0];
    if (LOCALE_COUNTRY_MAP[langPrefix]) {
      bestMatch = { country: LOCALE_COUNTRY_MAP[langPrefix], confidence: 40, method: 'lang_fallback' };
    }
  }
  
  return bestMatch;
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
  const geoMeta: Record<string, unknown> = { provider: "ipapi.co" };
  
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
        isEstimated: false,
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
      isEstimated: false,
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
      isEstimated: false,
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
      isEstimated: row.geoSource === "estimated",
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

  // 1. Check memory cache
  const memCached = memCache.get(cacheKey);
  if (memCached && memCached.expiresAt > now) {
    geoMeta.resolvedBy = "memory_cache";
    return { ...memCached.value, geoMeta };
  }

  // 2. Try Cloudflare/Vercel headers first (edge-resolved geo)
  const cfGeo = readCloudflareHeaders(req);
  const vercelCountry = (req.headers["x-vercel-ip-country"] as string)?.toUpperCase();
  const vercelCity = req.headers["x-vercel-ip-city"] as string | undefined;

  if (cfGeo.found) {
    geoLog("Header Detected (Cloudflare)", cfGeo.country || "Unknown", { city: cfGeo.city });
    if (cfGeo.country) logPriorityCountry(cfGeo.country, cfGeo.city, "Syncing to DB (Cloudflare)");
    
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
      isEstimated: false,
      geoMeta: { ...geoMeta, resolvedBy: "cloudflare" },
    };
    
    memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
    await saveToDbCache(cacheKey, ipHash, dayDate, result);
    
    return result;
  }

  if (vercelCountry && vercelCountry !== "XX") {
    geoLog("Header Detected (Vercel)", vercelCountry, { city: vercelCity });
    logPriorityCountry(vercelCountry, vercelCity || null, "Syncing to DB (Vercel)");
    
    const result: GeoResult = {
      ipHash,
      country: vercelCountry,
      region: null,
      city: vercelCity || null,
      timezone: hints.timezone || null,
      latitude: null,
      longitude: null,
      org: null,
      asn: null,
      lang: hints.lang || null,
      geoSource: "cf",
      geoConfidence: vercelCity ? "high" : "medium",
      confidence: 88,
      isDatacenter: false,
      isEstimated: false,
      geoMeta: { ...geoMeta, resolvedBy: "vercel" },
    };
    
    memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
    await saveToDbCache(cacheKey, ipHash, dayDate, result);
    
    return result;
  }

  // 3. Check DB cache - ONLY use if country is resolved
  const dbCached = await getFromDbCache(cacheKey);
  if (dbCached && dbCached.country) {
    geoLog("Loaded from Cache", dbCached.country, { source: "db" });
    geoMeta.resolvedBy = "db_cache";
    memCache.set(cacheKey, { value: dbCached, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
    return { ...dbCached, geoMeta };
  }
  // 🔧 FIX: Skip bad cache entries with no country, continue to fresh resolution

  // 4. Try ipapi.co (with daily guard) - ONLY return if country is resolved
  if (ip !== "0.0.0.0" && !isPrivateIp(ip)) {
    const canCall = await canCallIpapiToday();
    
    if (canCall) {
      const ipapiResult = await callIpapi(ip, ipHash);
      await incrementIpapiUsage();
      
      geoLog("API Called (ipapi.co)", ipapiResult.country || "Unknown", { city: ipapiResult.city });
      
      // 🔧 FIX: Only return and cache if country is successfully resolved
      if (ipapiResult.country) {
        logPriorityCountry(ipapiResult.country, ipapiResult.city, "Syncing to DB (ipapi.co)");
        geoMeta.resolvedBy = "ipapi.co";
        const result = { ...ipapiResult, lang: hints.lang || null, geoMeta: { ...geoMeta, ...ipapiResult.geoMeta } };
        
        memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
        await saveToDbCache(cacheKey, ipHash, dayDate, result);
        
        return result;
      }
      // If country is null, continue to next fallback
    } else {
      geoMeta.quotaExceeded = true;
    }
  }

  // 5. Try ip-api.com (free fallback, 45 req/min limit)
  if (ip !== "0.0.0.0" && !isPrivateIp(ip)) {
    const ipApiResult = await callIpApiCom(ip, ipHash);
    
    if (ipApiResult && ipApiResult.country) {
      logPriorityCountry(ipApiResult.country, ipApiResult.city, "Syncing to DB (ip-api.com)");
      geoMeta.resolvedBy = "ip-api.com";
      const result = { ...ipApiResult, lang: hints.lang || null, geoMeta: { ...geoMeta, ...ipApiResult.geoMeta } };
      
      memCache.set(cacheKey, { value: result, expiresAt: now + GEO_CACHE_TTL_HOURS * 60 * 60 * 1000 });
      await saveToDbCache(cacheKey, ipHash, dayDate, result);
      
      return result;
    }
  }

  // 6. V403: Try enhanced timezone+locale+language fallback mapping
  const estimatedCountry = estimateCountryFromHints(hints);
  if (estimatedCountry) {
    geoLog("Estimated Fallback (V403)", estimatedCountry.country, { 
      timezone: hints.timezone, 
      locale: hints.locale,
      confidence: estimatedCountry.confidence 
    });
    
    const result: GeoResult = {
      ipHash,
      country: estimatedCountry.country,
      region: null,
      city: null,
      timezone: hints.timezone || hints.intl?.timeZone || null,
      latitude: null,
      longitude: null,
      org: null,
      asn: null,
      lang: hints.lang || null,
      geoSource: "estimated",
      geoConfidence: estimatedCountry.confidence >= 60 ? "medium" : "low",
      confidence: estimatedCountry.confidence,
      isDatacenter: false,
      isEstimated: true,
      geoMeta: { 
        ...geoMeta, 
        resolvedBy: "timezone_locale_estimate",
        estimationMethod: estimatedCountry.method,
        rawLocale: hints.locale || hints.intl?.locale,
        rawTimezone: hints.timezone || hints.intl?.timeZone,
      },
    };
    
    memCache.set(cacheKey, { value: result, expiresAt: now + 12 * 60 * 60 * 1000 });
    await saveToDbCache(cacheKey, ipHash, dayDate, result);
    
    return result;
  }

  // 7. Final fallback to self-reported hints or unknown
  const geoSource: GeoSource = hints.selectedCountry ? "self" : (geoMeta.quotaExceeded ? "quota_guard" : "unknown");
  const confidence = hints.selectedCountry ? 30 : 10;
  
  geoLog("Final Fallback", hints.selectedCountry || "Unknown", { source: geoSource });
  
  const result: GeoResult = {
    ipHash,
    country: hints.selectedCountry || null,
    region: null,
    city: null,
    timezone: hints.timezone || hints.intl?.timeZone || null,
    latitude: null,
    longitude: null,
    org: null,
    asn: null,
    lang: hints.lang || null,
    geoSource,
    geoConfidence: "low",
    confidence,
    isDatacenter: false,
    isEstimated: false, // V403: self-reported (user selected) is NOT estimated, only fallback estimation is
    geoMeta: { ...geoMeta, resolvedBy: geoSource },
  };
  
  const ttl = geoSource === "self" ? 12 * 60 * 60 * 1000 : GEO_CACHE_TTL_HOURS * 60 * 60 * 1000;
  memCache.set(cacheKey, { value: result, expiresAt: now + ttl });
  await saveToDbCache(cacheKey, ipHash, dayDate, result);
  
  return result;
}

// Legacy compatibility functions
export function geoRank(source: GeoSource, confidence: GeoConfidence): number {
  const sourceRank: Record<GeoSource, number> = {
    cf: 5,
    ipapi: 4,
    estimated: 2, // V403: timezone+locale estimation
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
