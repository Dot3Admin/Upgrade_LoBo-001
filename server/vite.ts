import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { type Server } from "http";
import { fileURLToPath } from "url";

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const viteMod = await import("vite");
  const createViteServer = viteMod.createServer;
  const createLogger = viteMod.createLogger;
  const viteConfigModule = await import("../vite.config");
  const viteConfig = viteConfigModule.default;
  const nanoidMod = await import("nanoid");
  const nanoid = nanoidMod.nanoid;

  const viteLogger = createLogger();

  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg: string, options?: any) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    if (url.startsWith('/api/')) {
      return next();
    }

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

function resolveDistPath(): string | null {
  const candidates: string[] = [];

  try {
    if (typeof import.meta.dirname === 'string' && import.meta.dirname) {
      candidates.push(path.resolve(import.meta.dirname, "public"));
    }
  } catch {}

  try {
    if (import.meta.url) {
      const thisFile = fileURLToPath(import.meta.url);
      const thisDir = path.dirname(thisFile);
      const p = path.resolve(thisDir, "public");
      if (!candidates.includes(p)) candidates.push(p);
    }
  } catch {}

  const cwdCandidate = path.resolve(process.cwd(), "dist", "public");
  if (!candidates.includes(cwdCandidate)) candidates.push(cwdCandidate);

  console.log('[STATIC] Searching for build directory...');
  console.log('[STATIC] cwd:', process.cwd());
  try { console.log('[STATIC] import.meta.dirname:', import.meta.dirname); } catch { console.log('[STATIC] import.meta.dirname: UNAVAILABLE'); }
  try { console.log('[STATIC] import.meta.url:', import.meta.url); } catch { console.log('[STATIC] import.meta.url: UNAVAILABLE'); }

  for (const candidate of candidates) {
    const exists = fs.existsSync(candidate);
    const hasIndex = exists && fs.existsSync(path.join(candidate, 'index.html'));
    console.log(`[STATIC] Candidate: ${candidate} | exists=${exists} | hasIndex=${hasIndex}`);
    if (exists && hasIndex) {
      console.log(`[STATIC] ✅ Using: ${candidate}`);
      return candidate;
    }
  }

  console.error('[STATIC] ❌ No valid build directory found among candidates:', candidates);
  return null;
}

export function serveStatic(app: Express) {
  const distPath = resolveDistPath();

  if (!distPath) {
    console.error('[STATIC] ❌ CRITICAL: Cannot serve static files - no build directory found');
    console.error('[STATIC] Server will continue running but frontend will show error page');
    app.use("*", (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) return next();
      res.status(503).json({
        error: 'Frontend build not found',
        message: 'The server is running but static files are missing. Check build logs.',
        cwd: process.cwd(),
        dirname: (() => { try { return import.meta.dirname; } catch { return 'UNAVAILABLE'; } })(),
      });
    });
    return;
  }

  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html') || filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
  }));

  app.use("*", (req, res, next) => {
    const url = req.originalUrl;
    
    if (url.startsWith('/api/')) {
      return next();
    }
    
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
