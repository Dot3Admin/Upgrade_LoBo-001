import type { Request, Response, NextFunction } from "express";
import { timingSafeEqual } from "crypto";
import jwt from "jsonwebtoken";

const ADMIN_PATH = process.env.ADMIN_PATH;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const JWT_SECRET = process.env.SESSION_SECRET;
const TOKEN_EXPIRY = '24h';

if (!JWT_SECRET) {
  console.error('[🔐 SECRET ADMIN] CRITICAL: SESSION_SECRET is not set. Secret admin dashboard will be unavailable.');
}

function secureCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  try {
    const bufA = Buffer.from(a, 'utf-8');
    const bufB = Buffer.from(b, 'utf-8');
    if (bufA.length !== bufB.length) {
      const maxLen = Math.max(bufA.length, bufB.length);
      const paddedA = Buffer.alloc(maxLen);
      const paddedB = Buffer.alloc(maxLen);
      bufA.copy(paddedA);
      bufB.copy(paddedB);
      return timingSafeEqual(paddedA, paddedB) && bufA.length === bufB.length;
    }
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

interface AdminTokenPayload {
  type: 'admin';
  iat: number;
  exp: number;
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
  
  if (!ADMIN_PASSWORD || !JWT_SECRET) {
    return res.status(500).json({ error: "Server configuration error" });
  }
  
  if (secureCompare(password, ADMIN_PASSWORD)) {
    const token = jwt.sign(
      { type: 'admin' } as Omit<AdminTokenPayload, 'iat' | 'exp'>,
      JWT_SECRET,
      { 
        algorithm: 'HS256',
        expiresIn: TOKEN_EXPIRY 
      }
    );
    
    return res.json({ 
      success: true, 
      token
    });
  }
  
  return res.status(401).json({ error: "Invalid password" });
}

export function validateAdminToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!JWT_SECRET) {
    return res.status(500).json({ error: "Server configuration error" });
  }
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as AdminTokenPayload;
    
    if (decoded.type !== 'admin') {
      return res.status(401).json({ error: "Invalid token type" });
    }
    
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ error: "Token expired" });
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: "Invalid token" });
    }
    return res.status(401).json({ error: "Authentication failed" });
  }
}

export function getAdminPath(): string | undefined {
  return ADMIN_PATH;
}
