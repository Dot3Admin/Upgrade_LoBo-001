process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught Exception:', err.message);
  console.error('[FATAL] Stack:', err.stack);
});
process.on('unhandledRejection', (reason) => {
  console.error('[FATAL] Unhandled Rejection:', reason);
});
process.on('exit', (code) => {
  console.log(`[EXIT] Process exiting with code=${code} uptime=${Date.now() - Date.now()}ms`);
});
process.on('SIGTERM', () => {
  console.log('[SIGNAL] SIGTERM received');
});
process.on('SIGINT', () => {
  console.log('[SIGNAL] SIGINT received');
});

console.log(`[BOOT] Server starting... pid=${process.pid}, node=${process.version}, env=${process.env.NODE_ENV || 'unset'}`);
console.log(`[BOOT] process.env.PORT=${process.env.PORT || '(unset)'}, process.env.NODE_ENV=${process.env.NODE_ENV || '(unset)'}`);

import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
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
const bootStart = Date.now();
let bootComplete = false;

console.log(`[BOOT] T+0ms Express app created`);

// [STEP2 DIAG] — FIRST middleware: capture ALL requests BEFORE any route handler
app.use((req, res, next) => {
  const reqStart = Date.now();
  const m = req.method;
  const p = req.path;
  const logObj = {
    m, p,
    host: req.headers.host || '-',
    xfh: req.headers['x-forwarded-host'] || '-',
    xfp: req.headers['x-forwarded-proto'] || '-',
    xff: req.headers['x-forwarded-for'] || '-',
    ua: (req.headers['user-agent'] || '-').slice(0, 60),
    boot: bootComplete
  };
  if (p === '/') {
    console.log(`[HC-ROOT] IN ${JSON.stringify(logObj)}`);
  }
  if (p === '/_health') {
    console.log(`[HC-HEALTH] IN ${JSON.stringify(logObj)}`);
  }
  res.on('finish', () => {
    const ms = Date.now() - reqStart;
    const out = { m, p, s: res.statusCode, ms, host: logObj.host, xfh: logObj.xfh };
    if (p === '/') {
      console.log(`[HC-ROOT] OUT ${JSON.stringify(out)}`);
    }
    if (p === '/_health') {
      console.log(`[HC-HEALTH] OUT ${JSON.stringify(out)}`);
    }
    console.log(`[REQ] ${JSON.stringify(out)}`);
  });
  next();
});

// 🏥 1) Immediate root health check — always returns 200 before anything else
app.get('/', (req, res, next) => {
  if (bootComplete) return next();
  res.status(200).type('html').send('<!DOCTYPE html><html><head><meta charset="utf-8"><title>LoBo</title></head><body>ok</body></html>');
});
app.get('/_health', (_req, res) => {
  res.status(200).send('ok');
});
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', boot: bootComplete, uptime: Date.now() - bootStart });
});

// Basic middleware (lightweight, no I/O)
app.use(compression({
  filter: (req, res) => {
    if (req.path === '/events' || req.path.includes('/api/sse/')) return false;
    const contentType = res.getHeader('Content-Type');
    if (typeof contentType === 'string' && contentType.includes('text/event-stream')) return false;
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
  threshold: 1024,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

app.use((req, res, next) => {
  if (req.method === 'POST') {
    const safeBody = req.url === '/api/login' && req.body.password ? 
      { ...req.body, password: '[MASKED]' } : req.body;
    console.log('📤 POST 요청:', req.url, 'Body:', JSON.stringify(safeBody, null, 2));
  }
  next();
});

app.use('/uploads', express.static('uploads'));

app.use((req, res, next) => {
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

// 🏥 2) Listen IMMEDIATELY — port opens before heavy init
const port = Number(process.env.PORT) || 5000;
console.log(`[BOOT] T+${Date.now() - bootStart}ms Opening port — env.PORT=${process.env.PORT || '(unset)'} → final=${port}`);

const server = createServer(app);

server.on('connection', (socket) => {
  console.log(`[TCP] conn remote=${socket.remoteAddress} localPort=${port}`);
});
server.on('error', (e) => {
  console.log(`[TCP-ERR] ${e.message}`);
});

server.listen(port, '0.0.0.0', () => {
  const addr = server.address();
  console.log(`[BOOT] T+${Date.now() - bootStart}ms ✅ Listening ${JSON.stringify({ envPORT: process.env.PORT || '(unset)', finalPort: port, addr, pid: process.pid })}`);
  log(`serving on port ${port}`);

  server.timeout = 600000;
  server.keepAliveTimeout = 605000;
  server.headersTimeout = 610000;
});

// [STEP1 DIAG] Heartbeat — every 15s
setInterval(() => {
  const uptimeMs = Date.now() - bootStart;
  const rssMB = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
  console.log(`[HB] alive uptimeMs=${uptimeMs} rssMB=${rssMB} bootComplete=${bootComplete}`);
}, 15000);

// 🏥 3) Heavy initialization AFTER listen — non-blocking
console.log(`[BOOT] T+${Date.now() - bootStart}ms Starting heavy init (registerRoutes, serveStatic)...`);

(async () => {
  try {
    // Register API routes (may involve DB queries)
    console.log(`[BOOT] T+${Date.now() - bootStart}ms registerRoutes START`);
    await registerRoutes(app);
    console.log(`[BOOT] T+${Date.now() - bootStart}ms registerRoutes END`);

    // SSE router
    app.use("/api/sse", sseRouter);

    // Error handler (must be after routes)
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      if (res.headersSent) {
        console.warn('[⚠️ ERR_HANDLER] headers already sent, skipping JSON response');
        console.error('[⚠️ ERR_HANDLER] Error occurred after headers sent:', err.message || err);
        return;
      }
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      res.status(status).json({ message });
      throw err;
    });

    // Static files / Vite dev server
    if (app.get("env") === "development") {
      await setupVite(app, server);
      console.log(`[BOOT] T+${Date.now() - bootStart}ms Vite dev server ready`);
    } else {
      try {
        serveStatic(app);
        console.log(`[BOOT] T+${Date.now() - bootStart}ms ✅ Static file serving configured`);
      } catch (err) {
        console.error('[DEPLOY] ❌ serveStatic failed:', err);
      }
    }

    bootComplete = true;
    console.log(`[BOOT] T+${Date.now() - bootStart}ms ✅ Boot complete — all routes active`);

    // Knowledge Pool cleanup
    try {
      const { startPoolCleanupInterval } = await import('./search/knowledgePool');
      startPoolCleanupInterval();
      console.log('[🔒 V89.0] Knowledge Pool cleanup scheduler active');
    } catch (error) {
      console.error('[🔒 V89.0] Knowledge Pool cleanup scheduler failed:', error);
    }
  } catch (err) {
    console.error(`[BOOT] ❌ Heavy init failed:`, err);
    bootComplete = true;
    console.log(`[BOOT] T+${Date.now() - bootStart}ms ⚠️ Boot complete with errors — fallback active`);
  }
})();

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