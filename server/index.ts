process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught Exception:', err.message);
  console.error('[FATAL] Stack:', err.stack);
});
process.on('unhandledRejection', (reason) => {
  console.error('[FATAL] Unhandled Rejection:', reason);
});

console.log(`[BOOT] Server starting... pid=${process.pid}, node=${process.version}, env=${process.env.NODE_ENV || 'unset'}`);

import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import cron from "node-cron";
import { registerRoutes } from "./routes";
import { isAuthenticated } from "./auth";
import { sseRouter } from "./routes/sse";
import { setupVite, serveStatic, log } from "./vite";
// 🚫 DISABLED: 미사용 초기화 및 서비스 (서버 시작 최적화)
// import { initializeSampleAgents } from "./initialize-sample-agents";
// import { initializeSampleUsers, initializeSampleOrganizations } from "./initialize-sample-users";
// import { initializeLiveNews, runScheduledNewsUpdate } from "./googleNewsService";
// import { betResolutionService } from "./services/betResolutionService";
// marketWatcher.ts removed - Google Custom Search costs eliminated

// 🚀 Re-export broadcast functions from separate module (순환 참조 방지)
export {
  sseClients,
  getNextEventId,
  broadcastWithEventId,
  broadcastAgentUpdate,
  broadcastGroupChatDeleted,
  broadcastGroupChatStatus,
  broadcastGroupChatMessage,
  cleanupOldBroadcastEvents,
  type SSEClient,
  type BroadcastEvent
} from "./broadcast";

const app = express();

app.get('/_health', (_req, res) => {
  res.status(200).send('ok');
});

// Enable gzip compression for better performance (exclude SSE endpoint)
app.use(compression({
  filter: (req, res) => {
    // 🚫 SSE 엔드포인트는 압축 제외 (실시간 스트리밍 보장)
    if (req.path === '/events' || req.path.includes('/api/sse/')) {
      console.log('[🚫 COMPRESSION] SSE 엔드포인트 압축 제외');
      return false;
    }
    
    // text/event-stream 응답은 압축 제외
    const contentType = res.getHeader('Content-Type');
    if (typeof contentType === 'string' && contentType.includes('text/event-stream')) {
      console.log('[🚫 COMPRESSION] SSE 컨텐츠 타입 압축 제외');
      return false;
    }
    
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  threshold: 1024, // Only compress responses larger than 1KB
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

// 모든 POST 요청 로깅
app.use((req, res, next) => {
  if (req.method === 'POST') {
    // 🔒 SECURITY: Mask sensitive data in logs
    const safeBody = req.url === '/api/login' && req.body.password ? 
      { ...req.body, password: '[MASKED]' } : req.body;
    console.log('📤 POST 요청:', req.url, 'Body:', JSON.stringify(safeBody, null, 2));
  }
  next();
});

// Serve uploaded files statically
app.use('/uploads', express.static('uploads'));

// Add support for Korean filenames in multipart forms
app.use((req, res, next) => {
  // Set proper charset for handling Korean filenames
  req.setEncoding = req.setEncoding || (() => {});
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// 🏥 Health check endpoint for deployment systems (Replit autoscale)
// This MUST be registered BEFORE other routes to ensure it's always accessible
app.get('/api/health', (_req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development'
  });
});

// Use top-level await instead of async IIFE for better bundling compatibility
await registerRoutes(app);

// 🔵 V67.0: groupChatId별 SSE 엔드포인트 마운트
app.use("/api/sse", sseRouter);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  // 🔧 V655: SSE 응답이 이미 시작된 경우 JSON 응답 금지
  if (res.headersSent) {
    console.warn('[⚠️ ERR_HANDLER] headers already sent, skipping JSON response');
    console.error('[⚠️ ERR_HANDLER] Error occurred after headers sent:', err.message || err);
    return; // JSON 응답 없이 종료
  }
  
  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  res.status(status).json({ message });
  throw err;
});

// ALWAYS serve the app on port 5000
// this serves both the API and the client.
// It is the only port that is not firewalled.
const port = 5000;

console.log(`[DEPLOY] NODE_ENV=${process.env.NODE_ENV}, app.env=${app.get("env")}, cwd=${process.cwd()}`);

// 🚀 Production: Register static file serving BEFORE opening the port
// so that `/` responds immediately when the first health check arrives
if (app.get("env") !== "development") {
  console.log('[DEPLOY] Production mode - setting up static file serving BEFORE listen...');
  try {
    serveStatic(app);
    console.log('[DEPLOY] ✅ Static file serving configured successfully');
  } catch (err) {
    console.error('[DEPLOY] ❌ serveStatic failed:', err);
    console.error('[DEPLOY] Server will continue running without frontend');
  }
}

const server = app.listen({
  port,
  host: "0.0.0.0",
  reusePort: true,
}, async () => {
  log(`serving on port ${port}`);

  // 🕐 멀티-에이전트 처리를 위한 HTTP 타임아웃 증가 (기본 2분 → 10분)
  server.timeout = 600000; // 10분
  server.keepAliveTimeout = 605000; // 10분 5초
  server.headersTimeout = 610000; // 10분 10초
  console.log('[⏱️ TIMEOUT] HTTP 타임아웃 10분으로 설정 (멀티-에이전트 처리용)');

  // 🎯 V89.0: Knowledge Pool TTL Cleanup 스케줄러 시작
  try {
    const { startPoolCleanupInterval } = await import('./search/knowledgePool');
    startPoolCleanupInterval();
    console.log('[🔒 V89.0] Knowledge Pool cleanup scheduler active - runs every 5 minutes');
  } catch (error) {
    console.error('[🔒 V89.0] Knowledge Pool cleanup scheduler failed to start:', error);
  }

  // System now uses admin center managed database files only
  console.log("LoBo AI messenger now using admin center managed database files");
});

// Development: Set up Vite dev server (needs the server instance)
if (app.get("env") === "development") {
  await setupVite(app, server);
}

// Skip all sample data initialization - using admin center managed database files only
console.log("LoBo AI messenger integrated with admin center managed database files");

// ============================================================
// 📅 Scheduled News Updates - DISABLED (사용자 요청)
// ============================================================

// Initialize live news on server startup
(async () => {
  // 🚫 liveNewsData (실시간 RSS 피드) 비활성화됨
  console.log('[📅 CRON] News scheduler DISABLED - using DB-based news_cards only');
  
  // 🚫 DISABLED: Market Watcher service (10분마다 4대 지수 갱신)
  // startMarketWatcher();
  console.log('[🌐 CRON] Market Watcher DISABLED');
  
  // 🚫 DISABLED: Initialize news data immediately if empty
  // await initializeLiveNews();
  
  // 🚫 DISABLED: Schedule updates at 08:00 KST and 20:00 KST
  /*
  cron.schedule('0 23 * * *', async () => {
    console.log('[📅 CRON] Running 08:00 KST scheduled news update...');
    await runScheduledNewsUpdate();
    console.log('[🏆 CRON] Running bet resolution after news update...');
    try {
      await betResolutionService.checkAndResolveExpiredBets();
    } catch (error) {
      console.error('[🏆 CRON] Bet resolution error:', error);
    }
  }, {
    timezone: 'UTC'
  });
  
  cron.schedule('0 11 * * *', async () => {
    console.log('[📅 CRON] Running 20:00 KST scheduled news update...');
    await runScheduledNewsUpdate();
    console.log('[🏆 CRON] Running bet resolution after news update...');
    try {
      await betResolutionService.checkAndResolveExpiredBets();
    } catch (error) {
      console.error('[🏆 CRON] Bet resolution error:', error);
    }
  }, {
    timezone: 'UTC'
  });
  */
  
  // console.log('[📅 CRON] News scheduler active - updates at 08:00 & 20:00 KST');
  // console.log('[🏆 CRON] Bet resolution scheduler active - runs after each news update');
  
  // 🎭 Shadow Provoker Cleanup Job - 매 6시간마다 만료 항목 정리
  cron.schedule('0 */6 * * *', async () => {
    console.log('[🎭 CRON] Running provoker cleanup...');
    try {
      const { cleanupExpiredProvokers } = await import('./provokerService');
      const deleted = await cleanupExpiredProvokers();
      console.log(`[🎭 CRON] Provoker cleanup complete: ${deleted} items deleted`);
    } catch (error) {
      console.error('[🎭 CRON] Provoker cleanup error:', error);
    }
  }, {
    timezone: 'UTC'
  });
  
  console.log('[🎭 CRON] Provoker cleanup scheduler active - runs every 6 hours');
  
  // 📊 Analytics v2 Daily Aggregation - 매시간 실행 (현재 날짜 집계)
  cron.schedule('0 * * * *', async () => {
    console.log('[📊 CRON] Running analytics v2 daily aggregation...');
    try {
      const { runDailyAggregation } = await import('./analyticsV2Service');
      await runDailyAggregation();
      console.log('[📊 CRON] Analytics aggregation complete');
    } catch (error) {
      console.error('[📊 CRON] Analytics aggregation error:', error);
    }
  }, {
    timezone: 'UTC'
  });
  
  console.log('[📊 CRON] Analytics v2 aggregation scheduler active - runs every hour');
})();