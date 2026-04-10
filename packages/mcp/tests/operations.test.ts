import { describe, expect, it } from 'vitest';
import type { DiagramSchema } from '@pulse-diagram/core';
import { applyOperations } from '../src/tools/operations.js';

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

describe('applyOperations — add', () => {
  it('adds a node', () => {
    const { schema, applied, failed, errors } = applyOperations(base(), [
      { op: 'add_node', data: { id: 'c', label: 'C', shape: 'box' } },
    ]);
    expect(applied).toBe(1);
    expect(failed).toBe(0);
    expect(errors).toEqual([]);
    expect(schema.nodes).toHaveLength(3);
  });

  it('adds an edge', () => {
    const { schema, applied } = applyOperations(base(), [
      {
        op: 'add_edge',
        data: {
          from: { type: 'node', id: 'a' },
          to: { type: 'node', id: 'b' },
          style: 'solid',
          arrowHead: 'arrow',
        },
      },
    ]);
    expect(applied).toBe(1);
    expect(schema.edges).toHaveLength(1);
  });

  it('adds a group', () => {
    const { schema, applied } = applyOperations(base(), [
      { op: 'add_group', data: { id: 'g', label: 'G', order: 0, style: 'solid' } },
    ]);
    expect(applied).toBe(1);
    expect(schema.groups).toHaveLength(1);
  });

  it('rejects add_node with duplicate ID', () => {
    const { applied, failed, errors } = applyOperations(base(), [
      { op: 'add_node', data: { id: 'a', label: 'Dup', shape: 'box' } },
    ]);
    expect(applied).toBe(0);
    expect(failed).toBe(1);
    expect(errors[0]).toMatch(/duplicate/i);
  });
});

describe('applyOperations — update', () => {
  it('updates a node label via partial', () => {
    const { schema, applied } = applyOperations(base(), [
      { op: 'update_node', data: { id: 'a', label: 'Renamed' } },
    ]);
    expect(applied).toBe(1);
    expect(schema.nodes.find((n) => n.id === 'a')?.label).toBe('Renamed');
  });

  it('preserves other fields on update', () => {
    const { schema } = applyOperations(base(), [
      { op: 'update_node', data: { id: 'a', color: 'blue' } },
    ]);
    const a = schema.nodes.find((n) => n.id === 'a')!;
    expect(a.label).toBe('A');
    expect(a.color).toBe('blue');
  });

  it('fails when updating a nonexistent node', () => {
    const { applied, failed } = applyOperations(base(), [
      { op: 'update_node', data: { id: 'ghost', label: 'Z' } },
    ]);
    expect(applied).toBe(0);
    expect(failed).toBe(1);
  });
});

describe('applyOperations — remove', () => {
  it('removes a node', () => {
    const { schema, applied } = applyOperations(base(), [
      { op: 'remove_node', data: { id: 'b' } },
    ]);
    expect(applied).toBe(1);
    expect(schema.nodes.map((n) => n.id)).toEqual(['a']);
  });

  it('removes a group and the nodes it contained lose their group ref', () => {
    const start = base();
    start.groups = [{ id: 'g', label: 'G', order: 0, style: 'solid' }];
    start.nodes[0]!.group = 'g';

    const { schema, applied } = applyOperations(start, [
      { op: 'remove_group', data: { id: 'g' } },
    ]);
    expect(applied).toBe(1);
    expect(schema.groups).toHaveLength(0);
    expect(schema.nodes[0]!.group).toBeUndefined();
  });
});

describe('applyOperations — atomicity', () => {
  it('applies successful ops even when later ops fail', () => {
    const { schema, applied, failed, errors } = applyOperations(base(), [
      { op: 'add_node', data: { id: 'c', label: 'C', shape: 'box' } },
      { op: 'add_node', data: { id: 'c', label: 'Dup', shape: 'box' } }, // fails
      { op: 'add_node', data: { id: 'd', label: 'D', shape: 'box' } },
    ]);
    expect(applied).toBe(2);
    expect(failed).toBe(1);
    expect(schema.nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(errors).toHaveLength(1);
  });
});
