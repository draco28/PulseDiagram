/**
 * HTTP + WebSocket server.
 *
 * Creates an Express app and a `ws` server sharing the same port via the
 * upgrade path. Everything binds to `127.0.0.1` only — this is a local-
 * only developer tool, not a service that should ever accept traffic from
 * the network.
 *
 * See spec section 6.8 (WebSocket Protocol) and NFR-010.
 */

import express, { type Express } from 'express';
import { createServer, type Server as HttpServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { createBridge, type Bridge } from '../bridge/bridge.js';
import { createClientMessageHandler } from '../bridge/client-handler.js';
import { createApiRouter } from './routes.js';
import type { ServerContext } from '../server/types.js';

export interface HttpServerOptions {
  readonly context: ServerContext;
  readonly port: number;
  readonly host?: string;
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
