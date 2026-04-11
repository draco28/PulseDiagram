/**
 * HTTP + WebSocket server.
 *
 * Creates an Express app and a `ws` server sharing the same port via the
 * upgrade path. Everything binds to `127.0.0.1` only — this is a local-
 * only developer tool, not a service that should ever accept traffic from
 * the network.
 *
 * When a UI build directory is provided, Express also serves those
 * static files and falls back to `index.html` for client-side routing.
 *
 * See spec section 6.8 (WebSocket Protocol) and NFR-010.
 */

import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { createServer, type Server as HttpServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { WebSocketServer } from 'ws';
import { createBridge, type Bridge } from '../bridge/bridge.js';
import { createClientMessageHandler } from '../bridge/client-handler.js';
import { createApiRouter } from './routes.js';
import type { ServerContext } from '../server/types.js';

export interface HttpServerOptions {
  readonly context: ServerContext;
  readonly port: number;
  readonly host?: string;
  /**
   * Absolute path to a directory containing the built UI (index.html + assets).
   * When provided, Express serves those files and falls back to index.html for
   * unknown GET routes so the client-side router can handle them.
   */
  readonly staticDir?: string;
}

export interface HttpServerHandle {
  readonly app: Express;
  readonly httpServer: HttpServer;
  readonly bridge: Bridge;
  /** Actual bound port (useful when port 0 is requested for tests). */
  readonly port: number;
  close(): Promise<void>;
}

const DEFAULT_HOST = '127.0.0.1';

export async function startHttpServer(options: HttpServerOptions): Promise<HttpServerHandle> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createApiRouter(options.context));

  if (options.staticDir !== undefined && existsSync(options.staticDir)) {
    mountStaticUi(app, options.staticDir);
  }

  const httpServer = createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const bridge = createBridge();
  bridge.attach(wss);
  bridge.onClientMessage(createClientMessageHandler(options.context));

  const host = options.host ?? DEFAULT_HOST;

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(options.port, host, () => {
      httpServer.off('error', reject);
      resolve();
    });
  });

  const address = httpServer.address();
  const port = typeof address === 'object' && address !== null ? address.port : options.port;

  const close = async (): Promise<void> => {
    bridge.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  };

  return { app, httpServer, bridge, port, close };
}

/**
 * Mounts the built UI at the root and adds an SPA fallback so client-side
 * routes resolve to index.html instead of 404.
 */
function mountStaticUi(app: Express, staticDir: string): void {
  app.use(express.static(staticDir));
  const indexHtml = join(staticDir, 'index.html');
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    if (!existsSync(indexHtml)) {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
}
