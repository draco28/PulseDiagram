import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import { createProjectTool } from '../src/tools/project-tools.js';
import {
  createDiagramTool,
  updateDiagramTool,
  getDiagramStateTool,
  listDiagramsTool,
  deleteDiagramTool,
} from '../src/tools/diagram-tools.js';
import { ToolError } from '../src/server/errors.js';
import type { ServerContext } from '../src/server/types.js';
import type { DiagramSchema } from '@pulse-diagram/core';

let dataDir: string;
let broadcasts: unknown[];
let ctx: ServerContext;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'pulse-diagram-diag-'));
  broadcasts = [];
  ctx = {
    projects: await createProjectStore({ dataDir }),
    diagrams: await createDiagramStore({ dataDir }),
    bridge: { broadcast: (msg) => broadcasts.push(msg) },
    dataDir,
  };
  await createProjectTool.handler({ name: 'Test' }, ctx);
  broadcasts.length = 0;
});

afterEach(() => {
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

describe('create_diagram tool', () => {
  it('creates a diagram with node/edge/group counts', async () => {
    const result = (await createDiagramTool.handler(
      { projectId: 'test', schema: sampleSchema },
      ctx,
    )) as { diagramId: string; nodeCount: number; edgeCount: number; groupCount: number };

    expect(result.diagramId).toBeTruthy();
    expect(result.nodeCount).toBe(2);
    expect(result.edgeCount).toBe(1);
    expect(result.groupCount).toBe(0);
  });

  it('generates a thumbnail SVG', async () => {
    const result = (await createDiagramTool.handler(
      { projectId: 'test', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };
    const diagram = await ctx.diagrams.get(result.diagramId);
    expect(diagram?.thumbnail).toBeDefined();
    expect(diagram?.thumbnail?.startsWith('<svg')).toBe(true);
  });

  it('broadcasts diagram_created', async () => {
    await createDiagramTool.handler({ projectId: 'test', schema: sampleSchema }, ctx);
    expect(broadcasts).toContainEqual(expect.objectContaining({ type: 'diagram_created' }));
  });

  it('rejects an invalid schema with validation_error', async () => {
    const bad = { ...sampleSchema, nodes: [{ id: 'a', label: 'A' }] } as unknown as DiagramSchema;
    await expect(
      createDiagramTool.handler({ projectId: 'test', schema: bad }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
  });

  it('throws project_not_found when project does not exist', async () => {
    await expect(
      createDiagramTool.handler({ projectId: 'ghost', schema: sampleSchema }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
  });
});

describe('update_diagram tool', () => {
  async function seed(): Promise<string> {
    const result = (await createDiagramTool.handler(
      { projectId: 'test', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };
    return result.diagramId;
  }

  it('applies add_node and persists the new node', async () => {
    const diagramId = await seed();
    const result = (await updateDiagramTool.handler(
      {
        diagramId,
        operations: [{ op: 'add_node', data: { id: 'c', label: 'C', shape: 'box' } }],
      },
      ctx,
    )) as { applied: number };

    expect(result.applied).toBe(1);
    const stored = await ctx.diagrams.get(diagramId);
    expect(stored?.schema.nodes.map((n) => n.id)).toContain('c');
  });

  it('broadcasts diagram_updated', async () => {
    const diagramId = await seed();
    broadcasts.length = 0;
    await updateDiagramTool.handler(
      { diagramId, operations: [{ op: 'update_node', data: { id: 'a', label: 'Renamed' } }] },
      ctx,
    );
    expect(broadcasts).toContainEqual(expect.objectContaining({ type: 'diagram_updated' }));
  });

  it('reports failed ops without rolling back successful ones', async () => {
    const diagramId = await seed();
    const result = (await updateDiagramTool.handler(
      {
        diagramId,
        operations: [
          { op: 'add_node', data: { id: 'c', label: 'C', shape: 'box' } },
          { op: 'update_node', data: { id: 'ghost', label: 'Z' } },
        ],
      },
      ctx,
    )) as { applied: number; failed: number };

    expect(result.applied).toBe(1);
    expect(result.failed).toBe(1);
  });
});

describe('get_diagram_state tool', () => {
  async function seed(): Promise<string> {
    const result = (await createDiagramTool.handler(
      { projectId: 'test', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };
    return result.diagramId;
  }

  it('returns both schema and summary by default', async () => {
    const diagramId = await seed();
    const result = (await getDiagramStateTool.handler({ diagramId }, ctx)) as {
      schema: DiagramSchema;
      summary: { nodeCount: number; edgeCount: number; nodeIds: string[] };
    };
    expect(result.schema.nodes).toHaveLength(2);
    expect(result.summary.nodeCount).toBe(2);
    expect(result.summary.nodeIds).toEqual(['a', 'b']);
  });

  it('returns only summary in summary mode', async () => {
    const diagramId = await seed();
    const result = (await getDiagramStateTool.handler({ diagramId, include: 'summary' }, ctx)) as {
      schema?: DiagramSchema;
      summary: { nodeCount: number };
    };
    expect(result.schema).toBeUndefined();
    expect(result.summary.nodeCount).toBe(2);
  });

  it('returns only schema in schema mode', async () => {
    const diagramId = await seed();
    const result = (await getDiagramStateTool.handler({ diagramId, include: 'schema' }, ctx)) as {
      schema: DiagramSchema;
      summary?: unknown;
    };
    expect(result.schema.nodes).toHaveLength(2);
    expect(result.summary).toBeUndefined();
  });

  it('throws diagram_not_found for unknown diagram', async () => {
    await expect(getDiagramStateTool.handler({ diagramId: 'ghost' }, ctx)).rejects.toBeInstanceOf(
      ToolError,
    );
  });
});

describe('list_diagrams tool', () => {
  it('returns diagrams for a project with node counts', async () => {
    await createDiagramTool.handler({ projectId: 'test', schema: sampleSchema }, ctx);
    await createDiagramTool.handler(
      { projectId: 'test', schema: { ...sampleSchema, id: 's2', title: 'Two' } },
      ctx,
    );

    const result = (await listDiagramsTool.handler({ projectId: 'test' }, ctx)) as {
      diagrams: Array<{ id: string; title: string; nodeCount: number }>;
    };
    expect(result.diagrams).toHaveLength(2);
    expect(result.diagrams[0]!.nodeCount).toBe(2);
  });
});

describe('delete_diagram tool', () => {
  it('removes the diagram and broadcasts diagram_deleted', async () => {
    const result = (await createDiagramTool.handler(
      { projectId: 'test', schema: sampleSchema },
      ctx,
    )) as { diagramId: string };
    broadcasts.length = 0;

    await deleteDiagramTool.handler({ diagramId: result.diagramId }, ctx);
    expect(await ctx.diagrams.get(result.diagramId)).toBeUndefined();
    expect(broadcasts).toContainEqual(expect.objectContaining({ type: 'diagram_deleted' }));
  });

  it('throws diagram_not_found when deleting a ghost', async () => {
    await expect(deleteDiagramTool.handler({ diagramId: 'ghost' }, ctx)).rejects.toBeInstanceOf(
      ToolError,
    );
  });
});
