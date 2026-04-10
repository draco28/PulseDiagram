import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { createMcpServer } from '../src/server/server.js';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import { projectTools } from '../src/tools/project-tools.js';
import { diagramTools } from '../src/tools/diagram-tools.js';
import { exportTools } from '../src/tools/export-tools.js';
import { parseArgs, DEFAULT_PORT, HELP_TEXT } from '../src/cli/args.js';
import type { ServerContext, ToolDefinition } from '../src/server/types.js';
import type { DiagramSchema } from '@pulse-diagram/core';
import type { z } from 'zod';

// ---------------------------------------------------------------------------
// CLI argument parser
// ---------------------------------------------------------------------------

describe('parseArgs', () => {
  it('defaults to help with no args', () => {
    expect(parseArgs([]).command).toBe('help');
  });

  it('recognises serve with default port', () => {
    const args = parseArgs(['serve']);
    expect(args.command).toBe('serve');
    expect(args.port).toBe(DEFAULT_PORT);
  });

  it('parses --port flag', () => {
    expect(parseArgs(['serve', '--port', '4000']).port).toBe(4000);
  });

  it('parses --data-dir flag', () => {
    expect(parseArgs(['serve', '--data-dir', '/tmp/pd']).dataDir).toBe('/tmp/pd');
  });

  it('parses --no-open flag', () => {
    expect(parseArgs(['serve', '--no-open']).open).toBe(false);
  });

  it('parses export with input file and output', () => {
    const args = parseArgs(['export', 'in.json', '--output', 'out.svg', '--format', 'svg']);
    expect(args.command).toBe('export');
    expect(args.inputFile).toBe('in.json');
    expect(args.outputFile).toBe('out.svg');
    expect(args.format).toBe('svg');
  });

  it('returns version command for --version flag', () => {
    expect(parseArgs(['--version']).command).toBe('version');
  });

  it('HELP_TEXT mentions serve and export', () => {
    expect(HELP_TEXT).toContain('serve');
    expect(HELP_TEXT).toContain('export');
  });
});

// ---------------------------------------------------------------------------
// Full MCP loop via InMemoryTransport
// ---------------------------------------------------------------------------

describe('MCP full loop integration', () => {
  let dataDir: string;
  let client: Client;
  let teardown: () => Promise<void>;

  const sampleSchema: DiagramSchema = {
    id: 'integration',
    title: 'Integration Test',
    direction: 'TB',
    nodes: [
      { id: 'api', label: 'API', shape: 'box', color: 'blue' },
      { id: 'db', label: 'Database', shape: 'cylinder', color: 'gray' },
    ],
    edges: [
      { from: { type: 'node', id: 'api' }, to: { type: 'node', id: 'db' }, style: 'solid', arrowHead: 'arrow' },
    ],
    groups: [],
  };

  beforeEach(async () => {
    dataDir = mkdtempSync(join(tmpdir(), 'pulse-integration-'));
    const projects = await createProjectStore({ dataDir });
    const diagrams = await createDiagramStore({ dataDir });
    const broadcasts: unknown[] = [];
    const context: ServerContext = {
      projects,
      diagrams,
      bridge: { broadcast: (msg) => broadcasts.push(msg) },
      dataDir,
    };

    const tools: ReadonlyArray<ToolDefinition<z.ZodRawShape>> = [
      ...projectTools,
      ...diagramTools,
      ...exportTools,
    ];

    const handle = createMcpServer({ context, tools });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    client = new Client({ name: 'integration-client', version: '0.0.0' });
    await Promise.all([client.connect(clientTransport), handle.connect(serverTransport)]);

    teardown = async () => {
      await client.close();
      rmSync(dataDir, { recursive: true, force: true });
    };
  });

  afterEach(async () => {
    await teardown();
  });

  it('lists all 10 tools', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual([
      'create_diagram',
      'create_project',
      'delete_diagram',
      'delete_project',
      'export_diagram',
      'get_diagram_state',
      'import_diagram',
      'list_diagrams',
      'list_projects',
      'update_diagram',
    ]);
  });

  it('executes the full CRUD lifecycle', async () => {
    // Create project
    const project = (await client.callTool({
      name: 'create_project',
      arguments: { name: 'Integration Project' },
    })) as { structuredContent: { projectId: string } };
    const projectId = project.structuredContent.projectId;

    // Create diagram
    const diagram = (await client.callTool({
      name: 'create_diagram',
      arguments: { projectId, schema: sampleSchema },
    })) as { structuredContent: { diagramId: string; nodeCount: number } };
    expect(diagram.structuredContent.nodeCount).toBe(2);

    // Get state
    const state = (await client.callTool({
      name: 'get_diagram_state',
      arguments: { diagramId: diagram.structuredContent.diagramId, include: 'summary' },
    })) as { structuredContent: { summary: { nodeCount: number } } };
    expect(state.structuredContent.summary.nodeCount).toBe(2);

    // Update
    const update = (await client.callTool({
      name: 'update_diagram',
      arguments: {
        diagramId: diagram.structuredContent.diagramId,
        operations: [{ op: 'add_node', data: { id: 'cache', label: 'Cache', shape: 'cylinder' } }],
      },
    })) as { structuredContent: { applied: number } };
    expect(update.structuredContent.applied).toBe(1);

    // List
    const list = (await client.callTool({
      name: 'list_diagrams',
      arguments: { projectId },
    })) as { structuredContent: { diagrams: Array<{ nodeCount: number }> } };
    expect(list.structuredContent.diagrams[0]!.nodeCount).toBe(3);

    // Export
    const exportResult = (await client.callTool({
      name: 'export_diagram',
      arguments: {
        diagramId: diagram.structuredContent.diagramId,
        format: 'svg',
        outputPath: join(dataDir, 'out.svg'),
      },
    })) as { structuredContent: { size: number } };
    expect(exportResult.structuredContent.size).toBeGreaterThan(0);

    // Delete diagram
    await client.callTool({
      name: 'delete_diagram',
      arguments: { diagramId: diagram.structuredContent.diagramId },
    });

    // Delete project
    const del = (await client.callTool({
      name: 'delete_project',
      arguments: { projectId },
    })) as { structuredContent: { deleted: boolean; diagramsRemoved: number } };
    expect(del.structuredContent.deleted).toBe(true);
  });

  it('imports a diagram from a JSON file on disk', async () => {
    await client.callTool({ name: 'create_project', arguments: { name: 'Import' } });

    const source = join(dataDir, 'source.json');
    writeFileSync(source, JSON.stringify(sampleSchema), 'utf-8');

    const result = (await client.callTool({
      name: 'import_diagram',
      arguments: { projectId: 'import', filePath: source },
    })) as { structuredContent: { nodeCount: number; title: string } };

    expect(result.structuredContent.nodeCount).toBe(2);
    expect(result.structuredContent.title).toBe('Integration Test');
  });

  it('rejects an invalid schema via create_diagram', async () => {
    await client.callTool({ name: 'create_project', arguments: { name: 'Bad' } });
    const result = await client.callTool({
      name: 'create_diagram',
      arguments: { projectId: 'bad', schema: { id: 'x' } },
    });
    expect(result.isError).toBe(true);
  });
});
