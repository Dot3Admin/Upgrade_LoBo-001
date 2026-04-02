import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "../shared/schema";

neonConfig.webSocketConstructor = ws;

// 🔍 DB 연결 상태 로깅
const dbUrl = process.env.DATABASE_URL;
console.log(`[DB] Environment: ${process.env.NODE_ENV || 'development'}`);
console.log(`[DB] DATABASE_URL exists: ${!!dbUrl}`);
if (dbUrl) {
  // 연결 문자열에서 호스트만 추출 (비밀번호 마스킹)
  const urlMatch = dbUrl.match(/@([^/]+)/);
  console.log(`[DB] Host: ${urlMatch ? urlMatch[1] : 'unknown'}`);
}

if (!dbUrl) {
  console.error('[DB] ❌ CRITICAL: DATABASE_URL is not set!');
  console.error('[DB] For production deployment, ensure DATABASE_URL is configured in Deployment Secrets');
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database or configure deployment secrets?",
  );
}

export const pool = new Pool({ connectionString: dbUrl });
export const db = drizzle({ client: pool, schema });

// 🔍 서버 시작 시 DB 연결 테스트
(async () => {
  try {
    const result = await pool.query('SELECT NOW() as server_time');
    console.log(`[DB] ✅ Connection successful - Server time: ${result.rows[0]?.server_time}`);
  } catch (error: any) {
    console.error(`[DB] ❌ Connection failed: ${error.message}`);
    console.error(`[DB] Check if DATABASE_URL is correctly configured for ${process.env.NODE_ENV || 'development'} environment`);
  }
})();