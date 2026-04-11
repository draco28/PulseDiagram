/**
 * Bridge @pulse-diagram/core's layout output into React Flow's node/edge
 * format.
 *
 * React Flow expects:
 *   - Nodes with `position` in their *parent's* coordinate space. Root
 *     nodes use absolute coordinates; nested nodes are relative to their
 *     parentNode.
 *   - `parentId` (React Flow v12+) to establish containment and clipping.
 *   - `extent: 'parent'` to keep children from drifting outside.
 *
 * ELK already returns absolute coordinates, so for each nested node we
 * subtract its parent's position to get the relative offset React Flow
 * expects.
 *
 * Groups are rendered as React Flow nodes of type `'group'`. The
 * customization lives in our GroupNode component (Ticket 5).
 */

import type { LayoutResult, PositionedGroup, PositionedNode } from '@pulse-diagram/core';
import type { Edge as RfEdge, Node as RfNode } from '@xyflow/react';
import type { EdgeData, FlowNodeData, GroupData, NodeData } from '../types/flow.js';

export interface FlowGraph {
  readonly nodes: ReadonlyArray<RfNode<FlowNodeData>>;
  readonly edges: ReadonlyArray<RfEdge<EdgeData>>;
}

export function elkToReactFlow(layout: LayoutResult): FlowGraph {
  const groupsById = new Map(layout.groups.map((g) => [g.id, g]));

  const rfNodes: RfNode<FlowNodeData>[] = [];

  // Groups first so child nodes/subgroups reference a container that
  // already exists in the array (React Flow renders in order and
  // accepts forward references, but ordering by depth makes the graph
  // self-consistent and easier to reason about).
  const groupDepthOrder = sortGroupsByDepth(layout.groups);

  for (const group of groupDepthOrder) {
    rfNodes.push(groupToFlow(group, groupsById));
  }

  for (const node of layout.nodes) {
    rfNodes.push(nodeToFlow(node, groupsById));
  }

  const rfEdges: RfEdge<EdgeData>[] = layout.edges.map((edge) => ({
    id: edge.id,
    source: edge.from.id,
    target: edge.to.id,
    type: 'custom',
    data: {
      ...(edge.label !== undefined && { label: edge.label }),
      style: edge.style,
      arrowHead: edge.arrowHead,
      ...(edge.arrowTail !== undefined && { arrowTail: edge.arrowTail }),
      ...(edge.color !== undefined && { color: edge.color }),
      from: edge.from,
      to: edge.to,
    },
  }));

  return { nodes: rfNodes, edges: rfEdges };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sortGroupsByDepth(groups: readonly PositionedGroup[]): PositionedGroup[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const depth = new Map<string, number>();

  const compute = (id: string): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    const group = byId.get(id);
    if (group === undefined || group.parent === undefined) {
      depth.set(id, 0);
      return 0;
    }
    const d = compute(group.parent) + 1;
    depth.set(id, d);
    return d;
  };

  return [...groups].sort((a, b) => compute(a.id) - compute(b.id));
}

function groupToFlow(
  group: PositionedGroup,
  groupsById: Map<string, PositionedGroup>,
): RfNode<FlowNodeData> {
  const { x, y } = resolveRelativePosition(group.x, group.y, group.parent, groupsById);
  const data: GroupData = {
    kind: 'group',
    label: group.label,
    ...(group.color !== undefined && { color: group.color }),
    style: group.style,
  };
  return {
    id: group.id,
    type: 'group',
    position: { x, y },
    data,
    style: { width: group.width, height: group.height },
    ...(group.parent !== undefined && { parentId: group.parent, extent: 'parent' as const }),
  };
}

function nodeToFlow(
  node: PositionedNode,
  groupsById: Map<string, PositionedGroup>,
): RfNode<FlowNodeData> {
  const { x, y } = resolveRelativePosition(node.x, node.y, node.group, groupsById);
  const data: NodeData = {
    kind: 'node',
    label: node.label,
    shape: node.shape,
    ...(node.icon !== undefined && { icon: node.icon }),
    ...(node.color !== undefined && { color: node.color }),
    ...(node.sublabel !== undefined && { sublabel: node.sublabel }),
    ...(node.annotations !== undefined && { annotations: node.annotations }),
  };
  return {
    id: node.id,
    type: 'custom',
    position: { x, y },
    data,
    style: { width: node.width, height: node.height },
    ...(node.group !== undefined && { parentId: node.group, extent: 'parent' as const }),
  };
}

function resolveRelativePosition(
  absoluteX: number,
  absoluteY: number,
  parentId: string | undefined,
  groupsById: Map<string, PositionedGroup>,
): { x: number; y: number } {
  if (parentId === undefined) {
    return { x: absoluteX, y: absoluteY };
  }
  const parent = groupsById.get(parentId);
  if (parent === undefined) {
    return { x: absoluteX, y: absoluteY };
  }
  return { x: absoluteX - parent.x, y: absoluteY - parent.y };
}
