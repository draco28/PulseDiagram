/**
 * WebSocket bridge.
 *
 * A small event-emitter style layer that sits between the server (which
 * broadcasts typed events on mutations) and any number of WebSocket
 * clients (browsers). It also routes inbound client messages to a
 * registered handler, which is how the UI tells the server about edits
 * made in the property sidebar.
 *
 * The bridge is transport-agnostic: the HTTP server attaches a
 * `WebSocketServer` instance after construction, and tests can drive it
 * without a real socket.
 */

import { WebSocket, WebSocketServer, type RawData } from 'ws';
import type { WSClientMessage, WSMessage } from './types.js';

export type ClientMessageHandler = (message: WSClientMessage) => void | Promise<void>;

export interface Bridge {
  /** Broadcast a typed message to every connected client. */
  broadcast(message: WSMessage): void;
  /** Register the handler that receives messages from clients. */
  onClientMessage(handler: ClientMessageHandler): void;
  /** Attach the bridge to a running `ws` server. */
  attach(wss: WebSocketServer): void;
  /** Number of active client connections. */
  clientCount(): number;
  /** Close all connections and detach the server. */
  close(): void;
}

export function createBridge(): Bridge {
  const clients = new Set<WebSocket>();
  let clientHandler: ClientMessageHandler | undefined;
  let attached: WebSocketServer | undefined;

  const attach = (wss: WebSocketServer): void => {
    attached = wss;
    wss.on('connection', (socket) => {
      clients.add(socket);

      socket.on('message', async (data) => {
        const parsed = parseClientMessage(data);
        if (parsed === undefined) return;
        if (clientHandler !== undefined) {
          try {
            await clientHandler(parsed);
          } catch {
            // Failures in the client handler must not crash the socket.
          }
        }
      });

      socket.on('close', () => {
        clients.delete(socket);
      });

      socket.on('error', () => {
        clients.delete(socket);
      });
    });
  };

  const broadcast = (message: WSMessage): void => {
    const payload = JSON.stringify(message);
    for (const socket of clients) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(payload);
      }
    }
  };

  const onClientMessage = (handler: ClientMessageHandler): void => {
    clientHandler = handler;
  };

  const clientCount = (): number => clients.size;

  const close = (): void => {
    for (const socket of clients) {
      socket.terminate();
    }
    clients.clear();
    attached?.close();
    attached = undefined;
  };

  return { broadcast, onClientMessage, attach, clientCount, close };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VALID_CLIENT_TYPES = new Set([
  'node_updated',
  'edge_updated',
  'group_updated',
  'node_moved',
  'relayout',
  'export_request',
]);

function parseClientMessage(data: RawData): WSClientMessage | undefined {
  try {
    const str = typeof data === 'string' ? data : data.toString('utf-8');
    const parsed = JSON.parse(str) as unknown;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'type' in parsed &&
      typeof (parsed as { type: unknown }).type === 'string' &&
      VALID_CLIENT_TYPES.has((parsed as { type: string }).type)
    ) {
      return parsed as WSClientMessage;
    }
  } catch {
    // Silently drop malformed messages.
  }
  return undefined;
}
