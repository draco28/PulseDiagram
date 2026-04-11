/**
 * WebSocket client hook.
 *
 * Manages the lifecycle of a single WebSocket connection to the Pulse
 * Diagram server. Auto-reconnects with exponential backoff (1s → 30s cap)
 * on any unexpected close, and dispatches incoming messages into the
 * Zustand store via `applyWsMessage`.
 *
 * Usage:
 *   ```tsx
 *   function App() {
 *     useWebSocket();
 *     return <Dashboard />;
 *   }
 *   ```
 *
 * The hook connects once (top-level in the component tree) and keeps the
 * socket alive for the lifetime of the session. Components read status
 * and data from the store; they never hold the socket themselves.
 */

import { useEffect, useRef } from 'react';
import { useStore } from '../state/store.js';
import type { WSMessage } from '../types/ws.js';

const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;

export interface UseWebSocketOptions {
  readonly url?: string;
}

export function useWebSocket(options: UseWebSocketOptions = {}): void {
  const socketRef = useRef<WebSocket | undefined>(undefined);
  const backoffRef = useRef(INITIAL_BACKOFF_MS);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    const url = options.url ?? defaultWebSocketUrl();

    const setStatus = useStore.getState().setWsStatus;
    const applyMessage = useStore.getState().applyWsMessage;

    const connect = (): void => {
      if (cancelledRef.current) return;
      setStatus(socketRef.current === undefined ? 'connecting' : 'reconnecting');

      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.addEventListener('open', () => {
        backoffRef.current = INITIAL_BACKOFF_MS;
        setStatus('open');
      });

      socket.addEventListener('message', (event) => {
        const message = parseWsMessage(event.data);
        if (message !== undefined) applyMessage(message);
      });

      socket.addEventListener('close', () => {
        socketRef.current = undefined;
        if (cancelledRef.current) return;
        setStatus('reconnecting');
        scheduleReconnect();
      });

      socket.addEventListener('error', () => {
        // `error` is always followed by `close`; the close handler will
        // kick off the reconnect. We just make sure the socket is torn
        // down here to free its resources.
        try {
          socket.close();
        } catch {
          /* no-op */
        }
      });
    };

    const scheduleReconnect = (): void => {
      const delay = backoffRef.current;
      backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF_MS);
      reconnectTimerRef.current = setTimeout(connect, delay);
    };

    connect();

    return () => {
      cancelledRef.current = true;
      if (reconnectTimerRef.current !== undefined) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = undefined;
      }
      const socket = socketRef.current;
      if (socket !== undefined) {
        socket.close();
        socketRef.current = undefined;
      }
      useStore.getState().setWsStatus('closed');
    };
    // Only reconnect when the URL changes, not on unrelated re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.url]);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function defaultWebSocketUrl(): string {
  if (typeof window === 'undefined') return 'ws://127.0.0.1:3000/ws';
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function parseWsMessage(data: unknown): WSMessage | undefined {
  if (typeof data !== 'string') return undefined;
  try {
    const parsed = JSON.parse(data) as unknown;
    if (typeof parsed === 'object' && parsed !== null && 'type' in parsed) {
      return parsed as WSMessage;
    }
  } catch {
    /* malformed payload — drop */
  }
  return undefined;
}
