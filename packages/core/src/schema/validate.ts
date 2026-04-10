/**
 * DiagramSchema validation.
 *
 * Two-phase validation:
 *   1. Structural — Zod parses input against `DiagramSchemaSchema`.
 *      Any missing/wrong-typed fields surface as errors.
 *   2. Semantic — cross-reference checks that Zod cannot express:
 *        - duplicate IDs (node/group/edge)
 *        - dangling edge endpoints
 *        - missing group parents
 *        - cycles in the group parent graph
 *        - warnings for parallel edges, empty groups, dangling group refs
 *
 * Errors reject the schema; warnings accept it with notes.
 *
 * See spec section 3.4 (Schema Validation Rules).
 */

import type { ZodIssue } from 'zod';
import { DiagramSchemaSchema, type DiagramSchema, type EndpointRef } from './types.js';

export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export function validate(input: unknown): ValidationResult {
  const parsed = DiagramSchemaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map(formatZodIssue),
      warnings: [],
    };
  }

  const schema = parsed.data;
  const errors: string[] = [];
  const warnings: string[] = [];

  collectDuplicateIdErrors(schema, errors);
  collectReferenceErrors(schema, errors);
  collectGroupParentErrors(schema, errors);

  // Only run warning-level checks when the schema is structurally sound —
  // otherwise we risk cascading false warnings from bad data.
  if (errors.length === 0) {
    collectWarnings(schema, warnings);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Zod issue formatting
// ---------------------------------------------------------------------------

function formatZodIssue(issue: ZodIssue): string {
  const path = issue.path.length > 0 ? issue.path.join('.') : '<root>';
  return `${path}: ${issue.message}`;
}

// ---------------------------------------------------------------------------
// Semantic error checks
// ---------------------------------------------------------------------------

function collectDuplicateIdErrors(schema: DiagramSchema, errors: string[]): void {
  const nodeIds = new Set<string>();
  for (const node of schema.nodes) {
    if (nodeIds.has(node.id)) {
      errors.push(`nodes: duplicate node id "${node.id}"`);
    }
    nodeIds.add(node.id);
  }

  const groupIds = new Set<string>();
  for (const group of schema.groups) {
    if (groupIds.has(group.id)) {
      errors.push(`groups: duplicate group id "${group.id}"`);
    }
    groupIds.add(group.id);
  }

  const edgeIds = new Set<string>();
  for (const edge of schema.edges) {
    if (edge.id === undefined) continue;
    if (edgeIds.has(edge.id)) {
      errors.push(`edges: duplicate edge id "${edge.id}"`);
    }
    edgeIds.add(edge.id);
  }
}

function collectReferenceErrors(schema: DiagramSchema, errors: string[]): void {
  const nodeIds = new Set(schema.nodes.map((n) => n.id));
  const groupIds = new Set(schema.groups.map((g) => g.id));

  schema.edges.forEach((edge, index) => {
    const fromError = checkEndpoint(edge.from, nodeIds, groupIds);
    if (fromError) {
      errors.push(`edges[${index}].from: ${fromError}`);
    }
    const toError = checkEndpoint(edge.to, nodeIds, groupIds);
    if (toError) {
      errors.push(`edges[${index}].to: ${toError}`);
    }
  });
}

function checkEndpoint(
  endpoint: EndpointRef,
  nodeIds: ReadonlySet<string>,
  groupIds: ReadonlySet<string>,
): string | undefined {
  if (endpoint.type === 'node' && !nodeIds.has(endpoint.id)) {
    return `references nonexistent node "${endpoint.id}"`;
  }
  if (endpoint.type === 'group' && !groupIds.has(endpoint.id)) {
    return `references nonexistent group "${endpoint.id}"`;
  }
  return undefined;
}

function collectGroupParentErrors(schema: DiagramSchema, errors: string[]): void {
  const groupIds = new Set(schema.groups.map((g) => g.id));

  // Dangling parent references
  for (const group of schema.groups) {
    if (group.parent !== undefined && !groupIds.has(group.parent)) {
      errors.push(`groups: group "${group.id}" parent references nonexistent group "${group.parent}"`);
    }
  }

  // Cycle detection via DFS on parent graph. Skip if any parents are already
  // dangling — cycles through missing nodes aren't meaningful.
  const parents = new Map<string, string>();
  for (const group of schema.groups) {
    if (group.parent !== undefined && groupIds.has(group.parent)) {
      parents.set(group.id, group.parent);
    }
  }

  for (const startId of parents.keys()) {
    const visited = new Set<string>();
    let cursor: string | undefined = startId;
    while (cursor !== undefined) {
      if (visited.has(cursor)) {
        errors.push(`groups: cycle detected in group parent chain starting at "${startId}"`);
        break;
      }
      visited.add(cursor);
      cursor = parents.get(cursor);
    }
  }
}

// ---------------------------------------------------------------------------
// Warning checks
// ---------------------------------------------------------------------------

function collectWarnings(schema: DiagramSchema, warnings: string[]): void {
  const groupIds = new Set(schema.groups.map((g) => g.id));

  // Nodes referencing nonexistent groups (warning, not error).
  for (const node of schema.nodes) {
    if (node.group !== undefined && !groupIds.has(node.group)) {
      warnings.push(`nodes: node "${node.id}" references nonexistent group "${node.group}" (will be rendered ungrouped)`);
    }
  }

  // Parallel edges (same endpoint pair) without explicit IDs.
  const pairCounts = new Map<string, number>();
  for (const edge of schema.edges) {
    if (edge.id !== undefined) continue;
    const key = endpointPairKey(edge.from, edge.to);
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of pairCounts) {
    if (count > 1) {
      warnings.push(`edges: ${count} parallel edges between ${key} without explicit IDs`);
    }
  }

  // Empty groups.
  const nodeGroupIds = new Set<string>();
  for (const node of schema.nodes) {
    if (node.group !== undefined) nodeGroupIds.add(node.group);
  }
  const childGroupIds = new Set<string>();
  for (const group of schema.groups) {
    if (group.parent !== undefined) childGroupIds.add(group.parent);
  }
  for (const group of schema.groups) {
    const hasChildNodes = nodeGroupIds.has(group.id);
    const hasChildGroups = childGroupIds.has(group.id);
    if (!hasChildNodes && !hasChildGroups) {
      warnings.push(`groups: group "${group.id}" is empty (no child nodes or subgroups)`);
    }
  }
}

function endpointPairKey(from: EndpointRef, to: EndpointRef): string {
  return `${from.type}:${from.id}->${to.type}:${to.id}`;
}
