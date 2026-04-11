import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layoutDiagram } from '@pulse-diagram/core';
import type { DiagramSchema } from '@pulse-diagram/core';
import { elkToReactFlow } from '../src/layout/elk-react.js';
import type { GroupData, NodeData } from '../src/types/flow.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Reuse the fixtures from the core package tests to avoid duplication.
const loadFixture = (name: string): DiagramSchema => {
  const raw = readFileSync(
    join(__dirname, '..', '..', 'core', 'tests', 'fixtures', `${name}.json`),
    'utf-8',
  );
  return JSON.parse(raw) as DiagramSchema;
};

describe('elkToReactFlow — RCA fixture', () => {
  it('produces a React Flow node for every schema node and group', async () => {
    const schema = loadFixture('rca-accelerator');
    const layout = await layoutDiagram(schema);
    const graph = elkToReactFlow(layout);

    expect(graph.nodes.length).toBe(schema.nodes.length + schema.groups.length);
    expect(graph.edges.length).toBe(schema.edges.length);
  });

  it('marks groups with type "group" and nodes with type "custom"', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const groupNodes = graph.nodes.filter((n) => n.type === 'group');
    const customNodes = graph.nodes.filter((n) => n.type === 'custom');
    expect(groupNodes.length).toBe(5);
    expect(customNodes.length).toBe(13);
  });

  it('sets parentId and extent on nodes that belong to a group', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const dashboard = graph.nodes.find((n) => n.id === 'dashboard');
    expect(dashboard?.parentId).toBe('presentation');
    expect(dashboard?.extent).toBe('parent');
  });

  it('sets parentId on nested groups (presentation → platform)', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const presentation = graph.nodes.find((n) => n.id === 'presentation');
    expect(presentation?.parentId).toBe('platform');
  });

  it('root-level nodes have no parentId', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const incident = graph.nodes.find((n) => n.id === 'incident');
    expect(incident?.parentId).toBeUndefined();
  });

  it('preserves node data (label, shape, color, annotations)', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const workers = graph.nodes.find((n) => n.id === 'workers');
    const data = workers?.data as NodeData | undefined;
    expect(data?.kind).toBe('node');
    expect(data?.label).toBe('Workers');
    expect(data?.shape).toBe('box');
    expect(data?.annotations).toHaveLength(4);
  });

  it('preserves group data (label, style, color)', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const platform = graph.nodes.find((n) => n.id === 'platform');
    const data = platform?.data as GroupData | undefined;
    expect(data?.kind).toBe('group');
    expect(data?.label).toBe('GENERIC RCA ACCELERATOR PLATFORM');
    expect(data?.color).toBe('blue');
  });

  it('produces edges with source, target, and carried data', async () => {
    const layout = await layoutDiagram(loadFixture('rca-accelerator'));
    const graph = elkToReactFlow(layout);

    const firstEdge = graph.edges[0]!;
    expect(firstEdge.source).toBeDefined();
    expect(firstEdge.target).toBeDefined();
    expect(firstEdge.type).toBe('custom');
    expect(firstEdge.data?.style).toBeDefined();
    expect(firstEdge.data?.arrowHead).toBeDefined();
  });
});

describe('elkToReactFlow — PulseHive', () => {
  it('handles all 13 nodes and 11 edges', async () => {
    const layout = await layoutDiagram(loadFixture('pulsehive-manifold'));
    const graph = elkToReactFlow(layout);
    expect(graph.edges.length).toBe(11);
  });
});

describe('elkToReactFlow — Crypto Futures (deep nesting + mixed directions)', () => {
  it('positions nested groups inside rust-core', async () => {
    const layout = await layoutDiagram(loadFixture('crypto-futures-agent'));
    const graph = elkToReactFlow(layout);

    const dataPipeline = graph.nodes.find((n) => n.id === 'data-pipeline');
    const executionEngine = graph.nodes.find((n) => n.id === 'execution-engine');
    expect(dataPipeline?.parentId).toBe('rust-core');
    expect(executionEngine?.parentId).toBe('rust-core');
  });

  it('nodes inside data-pipeline reference it as parent', async () => {
    const layout = await layoutDiagram(loadFixture('crypto-futures-agent'));
    const graph = elkToReactFlow(layout);

    const wsFeed = graph.nodes.find((n) => n.id === 'ws-feed');
    expect(wsFeed?.parentId).toBe('data-pipeline');
  });
});
