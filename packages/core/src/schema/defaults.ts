/**
 * Apply defaults to a validated DiagramSchema.
 *
 * Responsibilities:
 *   - Auto-generate edge IDs where omitted, using "{from.id}->{to.id}".
 *   - Deduplicate parallel edge IDs with a numeric suffix ("-2", "-3", ...).
 *
 * This pass is idempotent: re-running it on its own output is a no-op.
 */

import type { DiagramSchema, Edge, EndpointRef } from './types.js';

export function applyDefaults(schema: DiagramSchema): DiagramSchema {
  return {
    ...schema,
    edges: assignEdgeIds(schema.edges),
  };
}

function assignEdgeIds(edges: readonly Edge[]): Edge[] {
  const usedIds = new Set<string>();
  const result: Edge[] = [];

  // First pass: preserve explicit IDs so auto-generation avoids collisions.
  for (const edge of edges) {
    if (edge.id !== undefined) {
      usedIds.add(edge.id);
    }
  }

  for (const edge of edges) {
    if (edge.id !== undefined) {
      result.push(edge);
      continue;
    }
    const id = nextUniqueId(baseEdgeId(edge.from, edge.to), usedIds);
    usedIds.add(id);
    result.push({ ...edge, id });
  }

  return result;
}

function baseEdgeId(from: EndpointRef, to: EndpointRef): string {
  return `${from.id}->${to.id}`;
}

function nextUniqueId(base: string, used: ReadonlySet<string>): string {
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}
