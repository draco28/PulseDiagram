import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { startHttpServer, type HttpServerHandle } from '../src/http/server.js';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import { createProjectTool } from '../src/tools/project-tools.js';
import { createDiagramTool } from '../src/tools/diagram-tools.js';
import type { ServerContext } from '../src/server/types.js';
import type { DiagramSchema } from '@pulse-diagram/core';

let dataDir: string;
let ctx: ServerContext;
let handle: HttpServerHandle;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'pulse-http-'));
  const projects = await createProjectStore({ dataDir });
  const diagrams = await createDiagramStore({ dataDir });
  ctx = {
    projects,
    diagrams,
    bridge: { broadcast: () => {} },
    dataDir,
  };
  handle = await startHttpServer({ context: ctx, port: 0 });
  // Replace the stub bridge with the real one attached to the server so
  // tool handlers called during tests actually reach connected clients.
  (ctx as { bridge: typeof handle.bridge }).bridge = handle.bridge;
});

afterEach(async () => {
  await handle.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const sampleSchema: DiagramSchema = {
  id: 's',
  title: 'Sample',
  direction: 'TB',
  nodes: [
    { id: 'a', label: 'A', shape: 'box' },
    { id: 'b', label: 'B', shape: 'box' },
  ],
  edges: [
    { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid', arrowHead: 'arrow' },
  ],
  groups: [],
};

function fetchJson<T>(path: string): Promise<T> {
  return fetch(`http://127.0.0.1:${handle.port}${path}`).then((res) => res.json() as Promise<T>);
}

function connectWebSocket(): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${handle.port}/ws`);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function nextMessage(ws: WebSocket): Promise<unknown> {
  return new Promise((resolve) => {
    ws.once('message', (data) => {
      resolve(JSON.parse(data.toString('utf-8')));
    });
  });
}

// ---------------------------------------------------------------------------
// HTTP routes
// ---------------------------------------------------------------------------

describe('HTTP routes', () => {
  it('GET /api/health returns ok', async () => {
    const data = await fetchJson<{ status: string }>('/api/health');
    expect(data.status).toBe('ok');
  });

  it('GET /api/projects returns an empty list initially', async () => {
    const data = await fetchJson<{ projects: unknown[] }>('/api/projects');
    expect(data.projects).toEqual([]);
  });

  it('GET /api/projects returns created projects', async () => {
    await createProjectTool.handler({ name: 'P1' }, ctx);
    const data = await fetchJson<{ projects: Array<{ id: string; diagramCount: number }> }>(
      '/api/projects',
    );
    expect(data.projects).toHaveLength(1);
    expect(data.projects[0]!.id).toBe('p1');
  });

  it('GET /api/projects/:id returns project with diagrams', async () => {
    await createProjectTool.handler({ name: 'P1' }, ctx);
    await createDiagramTool.handler({ projectId: 'p1', schema: sampleSchema }, ctx);
    const data = await fetchJson<{
      project: { id: string };
      diagrams: Array<{ nodeCount: number }>;
    }>('/api/projects/p1');
    expect(data.project.id).toBe('p1');
    expect(data.diagrams).toHaveLength(1);
    expect(data.diagrams[0]!.nodeCount).toBe(2);
  });

  it('GET /api/projects/:id returns 404 for unknown project', async () => {
    const res = await fetch(`http://127.0.0.1:${handle.port}/api/projects/ghost`);
    expect(res.status).toBe(404);
  });

  it('GET /api/diagrams/:id returns a diagram', async () => {
    await createProjectTool.handler({ name: 'P1' }, ctx);
    const created = (await createDiagramTool.handler(
      { projectId: 'p1', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };
    const data = await fetchJson<{ schema: DiagramSchema }>(`/api/diagrams/${created.diagramId}`);
    expect(data.schema.nodes).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// WebSocket broadcast
// ---------------------------------------------------------------------------

describe('WebSocket bridge', () => {
  it('broadcasts project_created to connected clients', async () => {
    const ws = await connectWebSocket();
    const received = nextMessage(ws);
    await createProjectTool.handler({ name: 'Broadcast' }, ctx);
    const message = (await received) as { type: string };
    expect(message.type).toBe('project_created');
    ws.close();
  });

  it('broadcasts diagram_created with schema', async () => {
    await createProjectTool.handler({ name: 'P' }, ctx);
    const ws = await connectWebSocket();
    const received = nextMessage(ws);
    await createDiagramTool.handler({ projectId: 'p', schema: sampleSchema }, ctx);
    const message = (await received) as { type: string; schema: DiagramSchema };
    expect(message.type).toBe('diagram_created');
    expect(message.schema.nodes).toHaveLength(2);
    ws.close();
  });

  it('client messages persist via the client handler (node_updated)', async () => {
    await createProjectTool.handler({ name: 'P' }, ctx);
    const created = (await createDiagramTool.handler(
      { projectId: 'p', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };

    const ws = await connectWebSocket();
    const updatePromise = new Promise<unknown>((resolve) => {
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString('utf-8')) as { type: string };
        if (msg.type === 'diagram_updated') resolve(msg);
      });
    });
    ws.send(
      JSON.stringify({
        type: 'node_updated',
        diagramId: created.diagramId,
        nodeId: 'a',
        changes: { label: 'Renamed via WS' },
      }),
    );

    const update = (await updatePromise) as { schema: DiagramSchema };
    expect(update.schema.nodes.find((n) => n.id === 'a')?.label).toBe('Renamed via WS');

    const stored = await ctx.diagrams.get(created.diagramId);
    expect(stored?.schema.nodes.find((n) => n.id === 'a')?.label).toBe('Renamed via WS');
    ws.close();
  });
});
