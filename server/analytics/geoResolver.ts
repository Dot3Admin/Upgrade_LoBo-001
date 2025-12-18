import type { Request } from "express";
import geoip from "geoip-lite";

export type GeoSource = "cf" | "ip_lookup" | "self_reported" | "none";
export type GeoConfidence = "high" | "medium" | "low";

export interface ClientHints {
  timezone?: string;
  lang?: string;
  selectedCountry?: string;
}

export interface GeoResult {
  ip: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  lang: string | null;
  geoSource: GeoSource;
  geoConfidence: GeoConfidence;
  isDatacenter: boolean;
  geoMeta: Record<string, unknown>;
}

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

const DATACENTER_CITIES = [
  "Ashburn",
  "Council Bluffs",
  "Boardman",
  "The Dalles",
  "Dublin",
  "Frankfurt",
  "Tokyo",
  "Singapore",
  "Sydney",
  "Sao Paulo",
  "Mumbai",
  "Seoul",
  "Hong Kong",
  "Amsterdam",
  "London",
  "Paris",
  "Osaka",
  "North Virginia",
  "Oregon",
  "N. Virginia",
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

function getFirstPublicIp(forwardedFor: string): string | null {
  const ips = forwardedFor.split(",").map((s) => normalizeIp(s));
  for (const ip of ips) {
    if (!isPrivateIp(ip)) {
      return ip;
    }
  }
  return null;
}

export function getClientIp(req: Request): string | null {
  const cfConnecting = req.headers["cf-connecting-ip"] as string | undefined;
  if (cfConnecting) {
    const ip = normalizeIp(cfConnecting);
    if (!isPrivateIp(ip)) return ip;
  }

  const forwardedFor = req.headers["x-forwarded-for"] as string | undefined;
  if (forwardedFor) {
    const publicIp = getFirstPublicIp(forwardedFor);
    if (publicIp) return publicIp;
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

function readCloudflareHeaders(req: Request): {
  country: string | null;
  region: string | null;
  city: string | null;
  found: boolean;
} {
  const cfCountry = (req.headers["cf-ipcountry"] as string)?.toUpperCase();
  const cfCity = req.headers["cf-ipcity"] as string | undefined;
  const cfRegion = (req.headers["cf-region"] || req.headers["cf-region-code"]) as
    | string
    | undefined;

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

function lookupGeoByIp(ip: string): {
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
} {
  const lookup = geoip.lookup(ip);
  if (!lookup) {
    return { country: null, region: null, city: null, timezone: null };
  }
  return {
    country: lookup.country || null,
    region: lookup.region || null,
    city: lookup.city || null,
    timezone: lookup.timezone || null,
  };
}

function isDatacenterCity(city: string | null): boolean {
  if (!city) return false;
  const lowerCity = city.toLowerCase();
  return DATACENTER_CITIES.some((dc) => lowerCity.includes(dc.toLowerCase()));
}

export function resolveGeo(req: Request, hints: ClientHints = {}): GeoResult {
  const geoMeta: Record<string, unknown> = {};
  const ip = getClientIp(req);
  geoMeta.extractedIp = ip;
  geoMeta.cfConnectingIp = req.headers["cf-connecting-ip"] || null;
  geoMeta.xForwardedFor = req.headers["x-forwarded-for"] || null;

  let country: string | null = null;
  let region: string | null = null;
  let city: string | null = null;
  let timezone: string | null = hints.timezone || null;
  let lang: string | null = hints.lang || null;
  let geoSource: GeoSource = "none";
  let geoConfidence: GeoConfidence = "low";
  let isDatacenter = false;

  const cfGeo = readCloudflareHeaders(req);
  geoMeta.cfHeaders = {
    country: req.headers["cf-ipcountry"] || null,
    city: req.headers["cf-ipcity"] || null,
    region: req.headers["cf-region"] || req.headers["cf-region-code"] || null,
  };

  if (cfGeo.found) {
    country = cfGeo.country;
    region = cfGeo.region;
    city = cfGeo.city;
    geoSource = "cf";
    geoConfidence = city ? "high" : "medium";
    isDatacenter = isDatacenterCity(city);
    geoMeta.resolvedBy = "cloudflare";
  } else if (ip) {
    const ipGeo = lookupGeoByIp(ip);
    geoMeta.geoipLookup = ipGeo;

    if (ipGeo.country) {
      country = ipGeo.country;
      region = ipGeo.region;
      city = ipGeo.city;
      timezone = timezone || ipGeo.timezone;
      geoSource = "ip_lookup";
      geoConfidence = city ? "medium" : "low";
      isDatacenter = isDatacenterCity(city);
      geoMeta.resolvedBy = "geoip-lite";
    }
  }

  if (!country && hints.selectedCountry) {
    country = hints.selectedCountry;
    geoSource = "self_reported";
    geoConfidence = "low";
    geoMeta.resolvedBy = "self_reported";
  }

  if (!country) {
    geoSource = "none";
    geoConfidence = "low";
  }

  return {
    ip,
    country,
    region,
    city,
    timezone,
    lang,
    geoSource,
    geoConfidence,
    isDatacenter,
    geoMeta,
  };
}

export function geoRank(source: GeoSource, confidence: GeoConfidence): number {
  const sourceRank: Record<GeoSource, number> = {
    cf: 3,
    ip_lookup: 2,
    self_reported: 1,
    none: 0,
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
