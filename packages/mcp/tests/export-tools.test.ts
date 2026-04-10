import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import { createProjectTool } from '../src/tools/project-tools.js';
import { createDiagramTool } from '../src/tools/diagram-tools.js';
import { exportDiagramTool, importDiagramTool } from '../src/tools/export-tools.js';
import { ToolError } from '../src/server/errors.js';
import type { ServerContext } from '../src/server/types.js';
import type { DiagramSchema } from '@pulse-diagram/core';

let dataDir: string;
let workDir: string;
let ctx: ServerContext;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'pulse-diagram-export-'));
  workDir = mkdtempSync(join(tmpdir(), 'pulse-diagram-work-'));
  ctx = {
    projects: await createProjectStore({ dataDir }),
    diagrams: await createDiagramStore({ dataDir }),
    bridge: { broadcast: () => {} },
    dataDir,
  };
  await createProjectTool.handler({ name: 'P' }, ctx);
});

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
  rmSync(workDir, { recursive: true, force: true });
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

async function createDiagram(): Promise<string> {
  const result = (await createDiagramTool.handler({ projectId: 'p', schema: sampleSchema }, ctx)) as {
    diagramId: string;
  };
  return result.diagramId;
}

describe('export_diagram tool', () => {
  it('exports SVG to a file and returns its path and size', async () => {
    const diagramId = await createDiagram();
    const outputPath = join(workDir, 'out.svg');
    const result = (await exportDiagramTool.handler(
      { diagramId, format: 'svg', outputPath },
      ctx,
    )) as { path: string; size: number; format: string };

    expect(result.path).toBe(outputPath);
    expect(result.format).toBe('svg');
    expect(result.size).toBeGreaterThan(0);
    expect(existsSync(outputPath)).toBe(true);
    expect(readFileSync(outputPath, 'utf-8').startsWith('<svg')).toBe(true);
  });

  it('exports JSON to a file', async () => {
    const diagramId = await createDiagram();
    const outputPath = join(workDir, 'out.json');
    await exportDiagramTool.handler({ diagramId, format: 'json', outputPath }, ctx);
    const parsed = JSON.parse(readFileSync(outputPath, 'utf-8'));
    expect(parsed.schema.nodes).toHaveLength(2);
  });

  it('uses default output path when none is supplied', async () => {
    const diagramId = await createDiagram();
    const result = (await exportDiagramTool.handler(
      { diagramId, format: 'svg', outputDir: workDir },
      ctx,
    )) as { path: string };
    expect(result.path.endsWith('.svg')).toBe(true);
    expect(result.path.includes(workDir)).toBe(true);
  });

  it('throws unsupported_format for png and pdf', async () => {
    const diagramId = await createDiagram();
    await expect(
      exportDiagramTool.handler({ diagramId, format: 'png', outputPath: join(workDir, 'x.png') }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
    await expect(
      exportDiagramTool.handler({ diagramId, format: 'pdf', outputPath: join(workDir, 'x.pdf') }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
  });

  it('throws diagram_not_found for unknown diagram', async () => {
    await expect(
      exportDiagramTool.handler(
        { diagramId: 'ghost', format: 'svg', outputPath: join(workDir, 'x.svg') },
        ctx,
      ),
    ).rejects.toBeInstanceOf(ToolError);
  });
});

describe('import_diagram tool', () => {
  it('imports a JSON file as a new diagram in the target project', async () => {
    const source = join(workDir, 'src.json');
    writeFileSync(source, JSON.stringify(sampleSchema), 'utf-8');

    const result = (await importDiagramTool.handler(
      { projectId: 'p', filePath: source },
      ctx,
    )) as { diagramId: string; title: string; nodeCount: number };

    expect(result.title).toBe('Sample');
    expect(result.nodeCount).toBe(2);
    const stored = await ctx.diagrams.get(result.diagramId);
    expect(stored).toBeDefined();
  });

  it('accepts a wrapped DiagramFile format', async () => {
    const source = join(workDir, 'wrapped.json');
    writeFileSync(source, JSON.stringify({ title: 'Wrapped', schema: sampleSchema }), 'utf-8');
    const result = (await importDiagramTool.handler(
      { projectId: 'p', filePath: source },
      ctx,
    )) as { nodeCount: number };
    expect(result.nodeCount).toBe(2);
  });

  it('throws validation_error on an invalid schema', async () => {
    const source = join(workDir, 'bad.json');
    writeFileSync(source, JSON.stringify({ id: 'x' }), 'utf-8');
    await expect(
      importDiagramTool.handler({ projectId: 'p', filePath: source }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
  });

  it('throws filesystem_error for a missing file', async () => {
    await expect(
      importDiagramTool.handler({ projectId: 'p', filePath: join(workDir, 'nope.json') }, ctx),
    ).rejects.toBeInstanceOf(ToolError);
  });
});
