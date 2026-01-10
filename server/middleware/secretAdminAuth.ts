import type { Request, Response, NextFunction } from "express";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import bcrypt from "bcrypt";

const ADMIN_PATH = process.env.ADMIN_PATH;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');

function secureCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  try {
    const bufA = Buffer.from(a, 'utf-8');
    const bufB = Buffer.from(b, 'utf-8');
    if (bufA.length !== bufB.length) {
      const paddedA = Buffer.alloc(Math.max(bufA.length, bufB.length));
      const paddedB = Buffer.alloc(Math.max(bufA.length, bufB.length));
      bufA.copy(paddedA);
      bufB.copy(paddedB);
      return timingSafeEqual(paddedA, paddedB) && bufA.length === bufB.length;
    }
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function generateSecureToken(): string {
  const timestamp = Date.now().toString();
  const random = randomBytes(32).toString('hex');
  const payload = `${timestamp}:${random}`;
  const signature = createHash('sha256')
    .update(payload + SESSION_SECRET)
    .digest('hex');
  return Buffer.from(`${payload}:${signature}`).toString('base64');
}

function verifyToken(token: string): boolean {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const parts = decoded.split(':');
    if (parts.length !== 3) return false;
    
    const [timestamp, random, signature] = parts;
    const expectedSignature = createHash('sha256')
      .update(`${timestamp}:${random}` + SESSION_SECRET)
      .digest('hex');
    
    if (!secureCompare(signature, expectedSignature)) {
      return false;
    }
    
    const tokenAge = Date.now() - parseInt(timestamp, 10);
    const MAX_AGE = 24 * 60 * 60 * 1000;
    
    return tokenAge <= MAX_AGE;
  } catch {
    return false;
  }
}

export function validateAdminPath(req: Request, res: Response, next: NextFunction) {
  const requestPath = req.params.secretPath;
  
  if (!ADMIN_PATH || !secureCompare(requestPath, ADMIN_PATH)) {
    return res.status(404).json({ error: "Not Found" });
  }
  
  next();
}

export async function validateAdminPassword(req: Request, res: Response) {
  const { password } = req.body;
  
  if (!ADMIN_PASSWORD) {
    return res.status(500).json({ error: "Server configuration error" });
  }
  
  if (secureCompare(password, ADMIN_PASSWORD)) {
    return res.json({ 
      success: true, 
      token: generateSecureToken()
    });
  }
  
  return res.status(401).json({ error: "Invalid password" });
}

export function validateAdminToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const token = authHeader.substring(7);
  
  if (!verifyToken(token)) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  
  next();
}

export function getAdminPath(): string | undefined {
  return ADMIN_PATH;
}
