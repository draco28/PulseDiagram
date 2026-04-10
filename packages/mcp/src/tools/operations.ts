/**
 * Operation processor for `update_diagram`.
 *
 * Applies an ordered sequence of add/update/remove operations against an
 * immutable schema snapshot, returning a new schema plus counts and error
 * messages. Semantics:
 *
 *   - Each operation is atomic at the item level — duplicate-ID add fails
 *     cleanly, the schema is unchanged for that op, and we continue.
 *   - Operations are NOT transactional across the array — successful ops
 *     earlier in the sequence remain applied even if a later op fails.
 *   - Removing a group clears the `group` reference from any nodes that
 *     belonged to it (they become ungrouped rather than dangling).
 *
 * See spec section 5.2 (update_diagram).
 */

import type { DiagramSchema, Edge, Group, Node as DiagramNode } from '@pulse-diagram/core';

// ---------------------------------------------------------------------------
// Operation types
// ---------------------------------------------------------------------------

export type DiagramOperation =
  | { op: 'add_node'; data: DiagramNode }
  | { op: 'update_node'; data: Partial<DiagramNode> & { id: string } }
  | { op: 'remove_node'; data: { id: string } }
  | { op: 'add_edge'; data: Edge }
  | { op: 'update_edge'; data: Partial<Edge> & { id: string } }
  | { op: 'remove_edge'; data: { id: string } }
  | { op: 'add_group'; data: Group }
  | { op: 'update_group'; data: Partial<Group> & { id: string } }
  | { op: 'remove_group'; data: { id: string } };

export interface OperationResult {
  readonly schema: DiagramSchema;
  readonly applied: number;
  readonly failed: number;
  readonly errors: readonly string[];
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export function applyOperations(
  initial: DiagramSchema,
  operations: readonly DiagramOperation[],
): OperationResult {
  // Work on a mutable copy so we can apply ops sequentially. Arrays are
  // shallow-cloned; each mutation replaces affected entries.
  let schema: DiagramSchema = {
    ...initial,
    nodes: [...initial.nodes],
    edges: [...initial.edges],
    groups: [...initial.groups],
  };

  let applied = 0;
  let failed = 0;
  const errors: string[] = [];

  operations.forEach((operation, index) => {
    try {
      schema = applySingle(schema, operation);
      applied += 1;
    } catch (err) {
      failed += 1;
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`op[${index}] (${operation.op}): ${message}`);
    }
  });

  return { schema, applied, failed, errors };
}

// ---------------------------------------------------------------------------
// Individual operation handlers
// ---------------------------------------------------------------------------

function applySingle(schema: DiagramSchema, op: DiagramOperation): DiagramSchema {
  switch (op.op) {
    case 'add_node':
      return addNode(schema, op.data);
    case 'update_node':
      return updateNode(schema, op.data);
    case 'remove_node':
      return removeNode(schema, op.data.id);
    case 'add_edge':
      return addEdge(schema, op.data);
    case 'update_edge':
      return updateEdge(schema, op.data);
    case 'remove_edge':
      return removeEdge(schema, op.data.id);
    case 'add_group':
      return addGroup(schema, op.data);
    case 'update_group':
      return updateGroup(schema, op.data);
    case 'remove_group':
      return removeGroup(schema, op.data.id);
  }
}

// ---- Nodes ---------------------------------------------------------------

function addNode(schema: DiagramSchema, node: DiagramNode): DiagramSchema {
  if (schema.nodes.some((existing) => existing.id === node.id)) {
    throw new Error(`duplicate node id "${node.id}"`);
  }
  return { ...schema, nodes: [...schema.nodes, node] };
}

function updateNode(schema: DiagramSchema, patch: Partial<DiagramNode> & { id: string }): DiagramSchema {
  const index = schema.nodes.findIndex((n) => n.id === patch.id);
  if (index === -1) {
    throw new Error(`node "${patch.id}" not found`);
  }
  const nodes = [...schema.nodes];
  nodes[index] = { ...nodes[index]!, ...patch };
  return { ...schema, nodes };
}

function removeNode(schema: DiagramSchema, id: string): DiagramSchema {
  const next = schema.nodes.filter((n) => n.id !== id);
  if (next.length === schema.nodes.length) {
    throw new Error(`node "${id}" not found`);
  }
  // Also drop any edges that referenced this node so the schema stays valid.
  const edges = schema.edges.filter(
    (e) =>
      !((e.from.type === 'node' && e.from.id === id) || (e.to.type === 'node' && e.to.id === id)),
  );
  return { ...schema, nodes: next, edges };
}

// ---- Edges ---------------------------------------------------------------

function addEdge(schema: DiagramSchema, edge: Edge): DiagramSchema {
  if (edge.id !== undefined && schema.edges.some((existing) => existing.id === edge.id)) {
    throw new Error(`duplicate edge id "${edge.id}"`);
  }
  return { ...schema, edges: [...schema.edges, edge] };
}

function updateEdge(schema: DiagramSchema, patch: Partial<Edge> & { id: string }): DiagramSchema {
  const index = schema.edges.findIndex((e) => e.id === patch.id);
  if (index === -1) {
    throw new Error(`edge "${patch.id}" not found`);
  }
  const edges = [...schema.edges];
  edges[index] = { ...edges[index]!, ...patch };
  return { ...schema, edges };
}

function removeEdge(schema: DiagramSchema, id: string): DiagramSchema {
  const next = schema.edges.filter((e) => e.id !== id);
  if (next.length === schema.edges.length) {
    throw new Error(`edge "${id}" not found`);
  }
  return { ...schema, edges: next };
}

// ---- Groups --------------------------------------------------------------

function addGroup(schema: DiagramSchema, group: Group): DiagramSchema {
  if (schema.groups.some((existing) => existing.id === group.id)) {
    throw new Error(`duplicate group id "${group.id}"`);
  }
  return { ...schema, groups: [...schema.groups, group] };
}

function updateGroup(schema: DiagramSchema, patch: Partial<Group> & { id: string }): DiagramSchema {
  const index = schema.groups.findIndex((g) => g.id === patch.id);
  if (index === -1) {
    throw new Error(`group "${patch.id}" not found`);
  }
  const groups = [...schema.groups];
  groups[index] = { ...groups[index]!, ...patch };
  return { ...schema, groups };
}

function removeGroup(schema: DiagramSchema, id: string): DiagramSchema {
  const nextGroups = schema.groups.filter((g) => g.id !== id);
  if (nextGroups.length === schema.groups.length) {
    throw new Error(`group "${id}" not found`);
  }
  // Orphan the nodes that belonged to this group (rather than leaving
  // dangling references that would fail validation).
  const nodes = schema.nodes.map((node) => {
    if (node.group !== id) return node;
    const { group: _removed, ...rest } = node;
    return rest;
  });
  // Also unparent any subgroups of the removed group.
  const groups = nextGroups.map((group) => {
    if (group.parent !== id) return group;
    const { parent: _removed, ...rest } = group;
    return rest;
  });
  return { ...schema, nodes, groups };
}
