import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layoutDiagram, directionToElk } from '../src/layout/elk-layout.js';
import type { DiagramSchema, Direction } from '../src/schema/types.js';
import type { PositionedGroup, PositionedNode } from '../src/layout/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadFixture = (name: string): DiagramSchema =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf-8'));

// ---------------------------------------------------------------------------
// Geometry helpers (only used in tests)
// ---------------------------------------------------------------------------

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('directionToElk', () => {
  it.each<[Direction, string]>([
    ['TB', 'DOWN'],
    ['BT', 'UP'],
    ['LR', 'RIGHT'],
    ['RL', 'LEFT'],
  ])('maps %s to %s', (input, expected) => {
    expect(directionToElk(input)).toBe(expected);
  });
});

describe('layoutDiagram — RCA Accelerator', () => {
  const schema = loadFixture('rca-accelerator');

  it('produces a PositionedNode for every input node', async () => {
    const result = await layoutDiagram(schema);
    expect(result.nodes).toHaveLength(schema.nodes.length);
    const resultIds = new Set(result.nodes.map((n) => n.id));
    for (const node of schema.nodes) {
      expect(resultIds.has(node.id)).toBe(true);
    }
  });

  it('produces a PositionedGroup for every input group', async () => {
    const result = await layoutDiagram(schema);
    expect(result.groups).toHaveLength(schema.groups.length);
  });

  it('produces a PositionedEdge for every input edge with route points', async () => {
    const result = await layoutDiagram(schema);
    expect(result.edges).toHaveLength(schema.edges.length);
    for (const edge of result.edges) {
      expect(edge.routePoints.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('assigns numeric dimensions to every node', async () => {
    const result = await layoutDiagram(schema);
    for (const node of result.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.width).toBeGreaterThan(0);
      expect(node.height).toBeGreaterThan(0);
    }
  });

  it('does not overlap top-level groups', async () => {
    const result = await layoutDiagram(schema);
    const rootGroups = result.groups.filter((g) => g.parent === undefined);
    for (let i = 0; i < rootGroups.length; i += 1) {
      for (let j = i + 1; j < rootGroups.length; j += 1) {
        expect(overlaps(rootGroups[i]!, rootGroups[j]!)).toBe(false);
      }
    }
  });

  it('positions grouped nodes inside their group bounds', async () => {
    const result = await layoutDiagram(schema);
    const groupsById = new Map(result.groups.map((g) => [g.id, g]));
    for (const node of result.nodes) {
      if (node.group === undefined) continue;
      const group = groupsById.get(node.group);
      expect(group).toBeDefined();
      expect(contains(group!, node)).toBe(true);
    }
  });

  it('positions nested groups inside their parent group', async () => {
    const result = await layoutDiagram(schema);
    const groupsById = new Map(result.groups.map((g) => [g.id, g]));
    for (const group of result.groups) {
      if (group.parent === undefined) continue;
      const parent = groupsById.get(group.parent);
      expect(parent).toBeDefined();
      expect(contains(parent!, group)).toBe(true);
    }
  });
});

describe('layoutDiagram — PulseHive Manifold', () => {
  const schema = loadFixture('pulsehive-manifold');

  it('produces a valid layout', async () => {
    const result = await layoutDiagram(schema);
    expect(result.nodes).toHaveLength(schema.nodes.length);
    expect(result.edges).toHaveLength(schema.edges.length);
    expect(result.groups).toHaveLength(schema.groups.length);
  });

  it('handles bidirectional edges (arrowTail)', async () => {
    const result = await layoutDiagram(schema);
    const bidirectional = result.edges.find((e) => e.arrowTail !== undefined);
    expect(bidirectional).toBeDefined();
    expect(bidirectional!.routePoints.length).toBeGreaterThanOrEqual(2);
  });

  it('handles parallel edges with explicit IDs', async () => {
    const result = await layoutDiagram(schema);
    const lifecycle = result.edges.find((e) => e.id === 'field-ops-lifecycle');
    const decay = result.edges.find((e) => e.id === 'field-ops-decay');
    expect(lifecycle).toBeDefined();
    expect(decay).toBeDefined();
  });
});

describe('layoutDiagram — Crypto Futures Agent', () => {
  const schema = loadFixture('crypto-futures-agent');

  it('produces a valid LR-direction layout', async () => {
    const result = await layoutDiagram(schema);
    expect(result.nodes).toHaveLength(schema.nodes.length);
  });

  it('places nested groups inside rust-core', async () => {
    const result = await layoutDiagram(schema);
    const groupsById = new Map<string, PositionedGroup>(result.groups.map((g) => [g.id, g]));
    const rustCore = groupsById.get('rust-core');
    const dataPipeline = groupsById.get('data-pipeline');
    const executionEngine = groupsById.get('execution-engine');
    expect(rustCore).toBeDefined();
    expect(dataPipeline).toBeDefined();
    expect(executionEngine).toBeDefined();
    expect(contains(rustCore!, dataPipeline!)).toBe(true);
    expect(contains(rustCore!, executionEngine!)).toBe(true);
  });

  it('does not produce overlapping nodes inside the same group', async () => {
    const result = await layoutDiagram(schema);
    const byGroup = new Map<string, PositionedNode[]>();
    for (const node of result.nodes) {
      if (node.group === undefined) continue;
      const bucket = byGroup.get(node.group) ?? [];
      bucket.push(node);
      byGroup.set(node.group, bucket);
    }
    for (const nodes of byGroup.values()) {
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          expect(overlaps(nodes[i]!, nodes[j]!)).toBe(false);
        }
      }
    }
  });
});

describe('layoutDiagram — performance', () => {
  it('RCA layout completes under 500ms', async () => {
    const schema = loadFixture('rca-accelerator');
    const start = performance.now();
    await layoutDiagram(schema);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(500);
  });
});
