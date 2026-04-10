import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../src/schema/validate.js';
import type { DiagramSchema } from '../src/schema/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadFixture = (name: string): DiagramSchema =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf-8'));

describe('validate — valid schemas', () => {
  it('accepts the RCA Accelerator fixture', () => {
    const result = validate(loadFixture('rca-accelerator'));
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('accepts the PulseHive Manifold fixture', () => {
    const result = validate(loadFixture('pulsehive-manifold'));
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('accepts the Crypto Futures Agent fixture', () => {
    const result = validate(loadFixture('crypto-futures-agent'));
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });
});

describe('validate — structural errors (Zod)', () => {
  it('rejects non-object input', () => {
    expect(validate(null).valid).toBe(false);
    expect(validate('nope').valid).toBe(false);
    expect(validate(42).valid).toBe(false);
  });

  it('rejects schema missing required top-level fields', () => {
    const result = validate({ id: 'x', title: 'y' });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects a node with missing shape', () => {
    const schema = {
      id: 'd',
      title: 'Test',
      direction: 'TB',
      nodes: [{ id: 'n1', label: 'Node 1' }],
      edges: [],
      groups: [],
    };
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('shape'))).toBe(true);
  });

  it('rejects an edge with missing arrowHead', () => {
    const schema = {
      id: 'd',
      title: 'Test',
      direction: 'TB',
      nodes: [
        { id: 'a', label: 'A', shape: 'box' },
        { id: 'b', label: 'B', shape: 'box' },
      ],
      edges: [{ from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid' }],
      groups: [],
    };
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('arrowHead'))).toBe(true);
  });

  it('rejects a group with missing order', () => {
    const schema = {
      id: 'd',
      title: 'Test',
      direction: 'TB',
      nodes: [],
      edges: [],
      groups: [{ id: 'g', label: 'Group', style: 'solid' }],
    };
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('order'))).toBe(true);
  });
});

describe('validate — semantic errors', () => {
  const base = (): DiagramSchema => ({
    id: 'd',
    title: 'Test',
    direction: 'TB',
    nodes: [
      { id: 'a', label: 'A', shape: 'box' },
      { id: 'b', label: 'B', shape: 'box' },
    ],
    edges: [],
    groups: [],
  });

  it('rejects duplicate node IDs', () => {
    const schema = base();
    schema.nodes.push({ id: 'a', label: 'Duplicate', shape: 'box' });
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('duplicate'))).toBe(true);
  });

  it('rejects duplicate group IDs', () => {
    const schema = base();
    schema.groups = [
      { id: 'g', label: 'G1', order: 0, style: 'solid' },
      { id: 'g', label: 'G2', order: 1, style: 'solid' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('duplicate'))).toBe(true);
  });

  it('rejects duplicate explicit edge IDs', () => {
    const schema = base();
    schema.edges = [
      { id: 'e1', from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid', arrowHead: 'arrow' },
      { id: 'e1', from: { type: 'node', id: 'b' }, to: { type: 'node', id: 'a' }, style: 'solid', arrowHead: 'arrow' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('duplicate'))).toBe(true);
  });

  it('rejects edge referencing a nonexistent node', () => {
    const schema = base();
    schema.edges = [
      { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'ghost' }, style: 'solid', arrowHead: 'arrow' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('ghost'))).toBe(true);
  });

  it('rejects edge referencing a nonexistent group', () => {
    const schema = base();
    schema.edges = [
      { from: { type: 'node', id: 'a' }, to: { type: 'group', id: 'ghost' }, style: 'solid', arrowHead: 'arrow' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('ghost'))).toBe(true);
  });

  it('rejects a group whose parent does not exist', () => {
    const schema = base();
    schema.groups = [{ id: 'g1', label: 'G1', parent: 'missing', order: 0, style: 'solid' }];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('parent'))).toBe(true);
  });

  it('rejects a direct group parent cycle (A -> B -> A)', () => {
    const schema = base();
    schema.groups = [
      { id: 'a', label: 'A', parent: 'b', order: 0, style: 'solid' },
      { id: 'b', label: 'B', parent: 'a', order: 0, style: 'solid' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('cycle'))).toBe(true);
  });

  it('rejects a transitive group parent cycle (A -> B -> C -> A)', () => {
    const schema = base();
    schema.groups = [
      { id: 'a', label: 'A', parent: 'c', order: 0, style: 'solid' },
      { id: 'b', label: 'B', parent: 'a', order: 0, style: 'solid' },
      { id: 'c', label: 'C', parent: 'b', order: 0, style: 'solid' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.toLowerCase().includes('cycle'))).toBe(true);
  });
});

describe('validate — warnings', () => {
  const base = (): DiagramSchema => ({
    id: 'd',
    title: 'Test',
    direction: 'TB',
    nodes: [
      { id: 'a', label: 'A', shape: 'box' },
      { id: 'b', label: 'B', shape: 'box' },
    ],
    edges: [],
    groups: [],
  });

  it('warns when a node references a nonexistent group', () => {
    const schema = base();
    schema.nodes[0]!.group = 'ghost';
    const result = validate(schema);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.toLowerCase().includes('group'))).toBe(true);
  });

  it('warns on parallel edges between the same endpoints without explicit IDs', () => {
    const schema = base();
    schema.edges = [
      { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid', arrowHead: 'arrow' },
      { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'dashed', arrowHead: 'arrow' },
    ];
    const result = validate(schema);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.toLowerCase().includes('parallel'))).toBe(true);
  });

  it('warns on an empty group with no child nodes', () => {
    const schema = base();
    schema.groups = [{ id: 'empty', label: 'Empty', order: 0, style: 'solid' }];
    const result = validate(schema);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.toLowerCase().includes('empty'))).toBe(true);
  });

  it('does not warn on groups that contain child nodes', () => {
    const schema = base();
    schema.groups = [{ id: 'g', label: 'G', order: 0, style: 'solid' }];
    schema.nodes[0]!.group = 'g';
    const result = validate(schema);
    expect(result.warnings.some((w) => w.toLowerCase().includes('empty'))).toBe(false);
  });
});
