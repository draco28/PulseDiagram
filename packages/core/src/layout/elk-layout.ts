/**
 * ELK.js integration: DiagramSchema -> LayoutResult.
 *
 * Key mechanics:
 *   - Groups become ELK compound nodes. A group's `children` array contains
 *     both nested subgroups and leaf nodes that belong to the group.
 *   - Nested groups are built recursively so ELK's `INCLUDE_CHILDREN`
 *     hierarchy handling can compute nested layouts correctly.
 *   - Edge endpoints are raw IDs; ELK resolves whether they target a leaf
 *     node or a compound (group) node and routes accordingly.
 *   - The schema's per-diagram and per-group `direction` values are mapped
 *     onto ELK's `elk.direction` layout option at the appropriate level.
 *
 * See spec section 7 (Layout Engine Integration).
 */

import ElkConstructor, {
  type ElkExtendedEdge,
  type ElkNode,
  type LayoutOptions,
} from 'elkjs/lib/elk.bundled.js';
import { applyDefaults } from '../schema/defaults.js';
import type {
  DiagramSchema,
  Direction,
  Edge,
  Group,
  Node as DiagramNode,
} from '../schema/types.js';
import type {
  LayoutResult,
  Point,
  PositionedEdge,
  PositionedGroup,
  PositionedNode,
} from './types.js';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Computes a deterministic layout for the given diagram schema using ELK.js.
 *
 * The caller receives absolute positions in diagram-space coordinates, ready
 * to hand off to a renderer (SVG, React Flow, etc.). ELK is invoked without
 * a web worker so the function is usable from Node.js.
 */
export async function layoutDiagram(schema: DiagramSchema): Promise<LayoutResult> {
  const normalized = applyDefaults(schema);
  const elk = new ElkConstructor();

  const elkGraph = buildElkGraph(normalized);
  const result = await elk.layout(elkGraph);

  return extractPositions(result, normalized);
}

/** Maps a schema direction to ELK's direction enum value. */
export function directionToElk(direction: Direction): string {
  switch (direction) {
    case 'TB':
      return 'DOWN';
    case 'BT':
      return 'UP';
    case 'LR':
      return 'RIGHT';
    case 'RL':
      return 'LEFT';
  }
}

// ---------------------------------------------------------------------------
// Node sizing
// ---------------------------------------------------------------------------

const MIN_NODE_WIDTH = 150;
const MIN_NODE_HEIGHT = 60;
const BASE_LABEL_HEIGHT = 28;
const SUBLABEL_HEIGHT = 18;
const ANNOTATION_HEIGHT = 18;
const HORIZONTAL_PADDING = 28;
const APPROX_CHAR_WIDTH = 7.5;

interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * Estimates dimensions for a node without running in a browser (no canvas
 * text metrics available). The heuristic uses label length plus optional
 * sublabel and annotation rows. Consumers can override by setting
 * explicit `width` / `height` on the schema node.
 */
function computeNodeSize(node: DiagramNode): Size {
  if (node.width !== undefined && node.height !== undefined) {
    return { width: node.width, height: node.height };
  }

  const labels = [node.label, node.sublabel ?? ''].concat(node.annotations ?? []);
  const longest = labels.reduce((max, label) => Math.max(max, label.length), 0);
  const widthFromText = Math.ceil(longest * APPROX_CHAR_WIDTH) + HORIZONTAL_PADDING;

  let height = BASE_LABEL_HEIGHT;
  if (node.sublabel) height += SUBLABEL_HEIGHT;
  if (node.annotations) height += node.annotations.length * ANNOTATION_HEIGHT;
  height += 16; // top/bottom padding

  return {
    width: Math.max(MIN_NODE_WIDTH, widthFromText),
    height: Math.max(MIN_NODE_HEIGHT, height),
  };
}

// ---------------------------------------------------------------------------
// ELK graph construction
// ---------------------------------------------------------------------------

const ROOT_LAYOUT_OPTIONS = (direction: Direction): LayoutOptions => ({
  'elk.algorithm': 'layered',
  'elk.direction': directionToElk(direction),
  'elk.spacing.nodeNode': '40',
  'elk.spacing.edgeNode': '30',
  'elk.layered.spacing.nodeNodeBetweenLayers': '60',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.padding': '[top=30,left=20,bottom=20,right=20]',
});

const GROUP_LAYOUT_OPTIONS = (direction: Direction | undefined): LayoutOptions => {
  const opts: LayoutOptions = {
    'elk.padding': '[top=32,left=20,bottom=20,right=20]',
    'elk.spacing.nodeNode': '30',
  };
  if (direction !== undefined) {
    opts['elk.direction'] = directionToElk(direction);
  }
  return opts;
};

function buildElkGraph(schema: DiagramSchema): ElkNode {
  // Index nodes and groups for O(1) lookups during graph construction.
  const groupsById = new Map<string, Group>();
  for (const group of schema.groups) groupsById.set(group.id, group);

  const nodesByGroup = new Map<string | undefined, DiagramNode[]>();
  for (const node of schema.nodes) {
    const key = node.group !== undefined && groupsById.has(node.group) ? node.group : undefined;
    const bucket = nodesByGroup.get(key) ?? [];
    bucket.push(node);
    nodesByGroup.set(key, bucket);
  }

  const childGroupsByParent = new Map<string | undefined, Group[]>();
  for (const group of schema.groups) {
    const parent = group.parent ?? undefined;
    const bucket = childGroupsByParent.get(parent) ?? [];
    bucket.push(group);
    childGroupsByParent.set(parent, bucket);
  }

  // Stable ordering: groups sorted by their `order` field so ELK's layered
  // output reflects the user's intent even when ELK doesn't directly honour
  // the property.
  for (const bucket of childGroupsByParent.values()) {
    bucket.sort((a, b) => a.order - b.order);
  }

  const buildGroupNode = (group: Group): ElkNode => {
    const children: ElkNode[] = [];
    for (const sub of childGroupsByParent.get(group.id) ?? []) {
      children.push(buildGroupNode(sub));
    }
    for (const node of nodesByGroup.get(group.id) ?? []) {
      children.push(buildLeafNode(node));
    }
    return {
      id: group.id,
      layoutOptions: GROUP_LAYOUT_OPTIONS(group.direction),
      children,
    };
  };

  const rootChildren: ElkNode[] = [];
  for (const group of childGroupsByParent.get(undefined) ?? []) {
    rootChildren.push(buildGroupNode(group));
  }
  for (const node of nodesByGroup.get(undefined) ?? []) {
    rootChildren.push(buildLeafNode(node));
  }

  return {
    id: 'root',
    layoutOptions: ROOT_LAYOUT_OPTIONS(schema.direction),
    children: rootChildren,
    edges: schema.edges.map(buildElkEdge),
  };
}

function buildLeafNode(node: DiagramNode): ElkNode {
  const { width, height } = computeNodeSize(node);
  return {
    id: node.id,
    width,
    height,
  };
}

function buildElkEdge(edge: Edge): ElkExtendedEdge {
  // Zod guarantees defaults have been applied before this runs, so `edge.id`
  // is always defined.
  return {
    id: edge.id ?? `${edge.from.id}->${edge.to.id}`,
    sources: [edge.from.id],
    targets: [edge.to.id],
  };
}

// ---------------------------------------------------------------------------
// Position extraction
// ---------------------------------------------------------------------------

function extractPositions(result: ElkNode, schema: DiagramSchema): LayoutResult {
  const nodesById = new Map(schema.nodes.map((n) => [n.id, n]));
  const groupsById = new Map(schema.groups.map((g) => [g.id, g]));
  const edgesByElkId = new Map<string, Edge>();
  for (const edge of schema.edges) {
    // Each edge's id is guaranteed by applyDefaults at the call site.
    if (edge.id !== undefined) {
      edgesByElkId.set(edge.id, edge);
    }
  }

  const positionedNodes: PositionedNode[] = [];
  const positionedGroups: PositionedGroup[] = [];
  const positionedEdges: PositionedEdge[] = [];

  const visit = (elkNode: ElkNode, offsetX: number, offsetY: number): void => {
    const absoluteX = offsetX + (elkNode.x ?? 0);
    const absoluteY = offsetY + (elkNode.y ?? 0);
    const width = elkNode.width ?? 0;
    const height = elkNode.height ?? 0;

    if (elkNode.id !== 'root') {
      const group = groupsById.get(elkNode.id);
      const node = nodesById.get(elkNode.id);
      if (group !== undefined) {
        positionedGroups.push(groupToPositioned(group, absoluteX, absoluteY, width, height));
      } else if (node !== undefined) {
        positionedNodes.push(nodeToPositioned(node, absoluteX, absoluteY, width, height));
      }
    }

    // Edges under this container use the container's absolute origin as
    // their local origin for points returned by ELK.
    for (const elkEdge of (elkNode.edges ?? []) as ElkExtendedEdge[]) {
      const schemaEdge = edgesByElkId.get(elkEdge.id);
      if (schemaEdge === undefined) continue;
      positionedEdges.push(edgeToPositioned(schemaEdge, elkEdge, absoluteX, absoluteY));
    }

    // ELK reports child positions relative to this container, so recurse
    // with the container's absolute origin as the offset.
    for (const child of elkNode.children ?? []) {
      visit(child, absoluteX, absoluteY);
    }
  };

  visit(result, 0, 0);

  return {
    nodes: positionedNodes,
    edges: positionedEdges,
    groups: positionedGroups,
    width: result.width ?? 0,
    height: result.height ?? 0,
  };
}

function nodeToPositioned(
  node: DiagramNode,
  x: number,
  y: number,
  width: number,
  height: number,
): PositionedNode {
  return {
    id: node.id,
    label: node.label,
    ...(node.group !== undefined && { group: node.group }),
    shape: node.shape,
    ...(node.icon !== undefined && { icon: node.icon }),
    ...(node.color !== undefined && { color: node.color }),
    ...(node.sublabel !== undefined && { sublabel: node.sublabel }),
    ...(node.annotations !== undefined && { annotations: node.annotations }),
    x,
    y,
    width,
    height,
  };
}

function groupToPositioned(
  group: Group,
  x: number,
  y: number,
  width: number,
  height: number,
): PositionedGroup {
  return {
    id: group.id,
    label: group.label,
    ...(group.parent !== undefined && { parent: group.parent }),
    order: group.order,
    ...(group.color !== undefined && { color: group.color }),
    style: group.style,
    x,
    y,
    width,
    height,
  };
}

function edgeToPositioned(
  schemaEdge: Edge,
  elkEdge: ElkExtendedEdge,
  containerX: number,
  containerY: number,
): PositionedEdge {
  const routePoints = extractRoutePoints(elkEdge, containerX, containerY);

  return {
    id: schemaEdge.id ?? `${schemaEdge.from.id}->${schemaEdge.to.id}`,
    from: schemaEdge.from,
    to: schemaEdge.to,
    ...(schemaEdge.label !== undefined && { label: schemaEdge.label }),
    style: schemaEdge.style,
    arrowHead: schemaEdge.arrowHead,
    ...(schemaEdge.arrowTail !== undefined && { arrowTail: schemaEdge.arrowTail }),
    ...(schemaEdge.color !== undefined && { color: schemaEdge.color }),
    routePoints,
  };
}

function extractRoutePoints(
  elkEdge: ElkExtendedEdge,
  containerX: number,
  containerY: number,
): Point[] {
  const points: Point[] = [];
  const sections = elkEdge.sections ?? [];

  for (const section of sections) {
    points.push({
      x: section.startPoint.x + containerX,
      y: section.startPoint.y + containerY,
    });
    for (const bend of section.bendPoints ?? []) {
      points.push({ x: bend.x + containerX, y: bend.y + containerY });
    }
    points.push({
      x: section.endPoint.x + containerX,
      y: section.endPoint.y + containerY,
    });
  }

  // Guarantee at least two points so downstream consumers can draw a line.
  if (points.length < 2) {
    points.push({ x: containerX, y: containerY });
    if (points.length < 2) {
      points.push({ x: containerX + 1, y: containerY + 1 });
    }
  }

  return points;
}

