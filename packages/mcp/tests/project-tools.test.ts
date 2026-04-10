import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import {
  createProjectTool,
  listProjectsTool,
  deleteProjectTool,
} from '../src/tools/project-tools.js';
import { ToolError } from '../src/server/errors.js';
import type { ServerContext } from '../src/server/types.js';
import type { DiagramSchema } from '@pulse-diagram/core';

let dataDir: string;
let broadcasts: unknown[];
let ctx: ServerContext;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'pulse-diagram-tools-'));
  broadcasts = [];
  ctx = {
    projects: await createProjectStore({ dataDir }),
    diagrams: await createDiagramStore({ dataDir }),
    bridge: { broadcast: (msg) => broadcasts.push(msg) },
    dataDir,
  };
});

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

const sampleSchema: DiagramSchema = {
  id: 'x',
  title: 'X',
  direction: 'TB',
  nodes: [{ id: 'a', label: 'A', shape: 'box' }],
  edges: [],
  groups: [],
};

describe('create_project tool', () => {
  it('creates a project and returns its id, name, and path', async () => {
    const result = (await createProjectTool.handler({ name: 'My Project' }, ctx)) as {
      projectId: string;
      name: string;
      path: string;
    };
    expect(result.projectId).toBe('my-project');
    expect(result.name).toBe('My Project');
    expect(result.path.endsWith('my-project')).toBe(true);
  });

  it('broadcasts a project_created WebSocket event', async () => {
    await createProjectTool.handler({ name: 'Proj' }, ctx);
    expect(broadcasts).toHaveLength(1);
    expect(broadcasts[0]).toMatchObject({ type: 'project_created' });
  });

  it('accepts an optional description', async () => {
    const result = (await createProjectTool.handler(
      { name: 'Proj', description: 'A test project' },
      ctx,
    )) as { projectId: string };
    const project = await ctx.projects.get(result.projectId);
    expect(project?.description).toBe('A test project');
  });
});

describe('list_projects tool', () => {
  it('returns an empty list when no projects exist', async () => {
    const result = (await listProjectsTool.handler({}, ctx)) as {
      projects: Array<{ id: string; diagramCount: number }>;
    };
    expect(result.projects).toEqual([]);
  });

  it('includes diagram counts for each project', async () => {
    await createProjectTool.handler({ name: 'Proj A' }, ctx);
    await ctx.diagrams.create({ projectId: 'proj-a', title: 'D1', schema: sampleSchema });
    await ctx.diagrams.create({ projectId: 'proj-a', title: 'D2', schema: sampleSchema });

    const result = (await listProjectsTool.handler({}, ctx)) as {
      projects: Array<{ id: string; diagramCount: number; name: string; updatedAt: string }>;
    };
    expect(result.projects).toHaveLength(1);
    expect(result.projects[0]!.diagramCount).toBe(2);
  });
});

describe('delete_project tool', () => {
  it('deletes a project and returns the number of diagrams removed', async () => {
    await createProjectTool.handler({ name: 'ToDelete' }, ctx);
    await ctx.diagrams.create({ projectId: 'todelete', title: 'D1', schema: sampleSchema });
    await ctx.diagrams.create({ projectId: 'todelete', title: 'D2', schema: sampleSchema });

    const result = (await deleteProjectTool.handler({ projectId: 'todelete' }, ctx)) as {
      deleted: boolean;
      diagramsRemoved: number;
    };

    expect(result.deleted).toBe(true);
    expect(result.diagramsRemoved).toBe(2);
    expect(await ctx.projects.get('todelete')).toBeUndefined();
  });

  it('throws ToolError when the project does not exist', async () => {
    await expect(deleteProjectTool.handler({ projectId: 'ghost' }, ctx)).rejects.toBeInstanceOf(
      ToolError,
    );
  });

  it('broadcasts a project_deleted WebSocket event', async () => {
    await createProjectTool.handler({ name: 'Proj' }, ctx);
    broadcasts.length = 0;
    await deleteProjectTool.handler({ projectId: 'proj' }, ctx);
    expect(broadcasts).toContainEqual(expect.objectContaining({ type: 'project_deleted' }));
  });
});
