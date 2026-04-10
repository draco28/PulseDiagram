/**
 * SVG export: DiagramSchema -> self-contained SVG string.
 *
 * The output is a single <svg> element with:
 *   - dark canvas background
 *   - <defs> containing arrow marker definitions
 *   - group backgrounds (bottom layer)
 *   - edges (middle layer)
 *   - nodes (top layer)
 *
 * The function is pure string concatenation — no DOM, so it runs in Node.js.
 * Every user-supplied text value is XML-escaped.
 *
 * See spec section 10.4 (Shape Rendering Specs).
 */

import {
  CANVAS_BG,
  DEFAULT_EDGE,
  EDGE_LABEL,
  GROUP_BG,
  GROUP_BORDER,
  GROUP_LABEL,
  NODE_FILLS,
  NODE_TEXT,
} from '../palette.js';
import { ICON_PATHS } from '../icons.js';
import { layoutDiagram } from '../layout/elk-layout.js';
import type {
  LayoutResult,
  PositionedEdge,
  PositionedGroup,
  PositionedNode,
} from '../layout/types.js';
import type { ArrowType, DiagramSchema, EdgeColor, LineStyle, PaletteColor } from '../schema/types.js';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface SvgExportOptions {
  readonly padding?: number;
  readonly fontFamily?: string;
  readonly title?: boolean;
}

const DEFAULT_PADDING = 24;
const DEFAULT_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export async function exportSvg(
  schema: DiagramSchema,
  options: SvgExportOptions = {},
): Promise<string> {
  const layout = await layoutDiagram(schema);
  return renderSvg(schema, layout, options);
}

// ---------------------------------------------------------------------------
// Top-level rendering
// ---------------------------------------------------------------------------

function renderSvg(schema: DiagramSchema, layout: LayoutResult, options: SvgExportOptions): string {
  const padding = options.padding ?? DEFAULT_PADDING;
  const font = options.fontFamily ?? DEFAULT_FONT;
  const width = layout.width + padding * 2;
  const height = layout.height + padding * 2;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" ` +
      `font-family="${escapeAttribute(font)}">`,
  );
  parts.push(renderDefs());
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${CANVAS_BG}"/>`);

  parts.push(`<g transform="translate(${padding} ${padding})">`);

  // Render groups outermost-first so that children paint on top.
  const sortedGroups = sortGroupsForRender(layout.groups);
  for (const group of sortedGroups) {
    parts.push(renderGroup(group));
  }

  for (const edge of layout.edges) {
    parts.push(renderEdge(edge));
  }

  for (const node of layout.nodes) {
    parts.push(renderNode(node));
  }

  parts.push(`</g>`);
  parts.push(`</svg>`);

  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// <defs>: arrow markers
// ---------------------------------------------------------------------------

function renderDefs(): string {
  const markers = (['arrow', 'diamond', 'circle', 'none'] as const).map(renderArrowMarker).join('');
  return `<defs>${markers}</defs>`;
}

function renderArrowMarker(kind: ArrowType): string {
  // Each marker is rendered twice — once for the head (oriented to the line)
  // and once for the tail (reversed). We keep it simple and use only the
  // head version; the renderer flips via marker-start which ELK's direction
  // naturally handles.
  const id = `arrow-${kind}`;
  const commonAttrs = `id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"`;
  switch (kind) {
    case 'arrow':
      return (
        `<marker ${commonAttrs}>` +
        `<path d="M 0 0 L 10 5 L 0 10 z" fill="${DEFAULT_EDGE}"/>` +
        `</marker>`
      );
    case 'diamond':
      return (
        `<marker ${commonAttrs}>` +
        `<path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill="${DEFAULT_EDGE}"/>` +
        `</marker>`
      );
    case 'circle':
      return (
        `<marker ${commonAttrs}>` +
        `<circle cx="5" cy="5" r="4" fill="${DEFAULT_EDGE}"/>` +
        `</marker>`
      );
    case 'none':
      return `<marker ${commonAttrs}></marker>`;
  }
}

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

function sortGroupsForRender(groups: readonly PositionedGroup[]): PositionedGroup[] {
  // Parents before children so nested groups paint on top.
  const depth = new Map<string, number>();
  const byId = new Map(groups.map((g) => [g.id, g]));

  const computeDepth = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
    const group = byId.get(id);
    if (group === undefined || group.parent === undefined) {
      depth.set(id, 0);
      return 0;
    }
    const d = computeDepth(group.parent) + 1;
    depth.set(id, d);
    return d;
  };

  return [...groups].sort((a, b) => computeDepth(a.id) - computeDepth(b.id));
}

function renderGroup(group: PositionedGroup): string {
  const colour: PaletteColor = group.color ?? 'gray';
  const fill = GROUP_BG[colour];
  const stroke = GROUP_BORDER[colour];
  const dash = dashArrayFor(group.style);
  const rx = 10;

  const rect =
    `<rect x="${fmt(group.x)}" y="${fmt(group.y)}" ` +
    `width="${fmt(group.width)}" height="${fmt(group.height)}" ` +
    `rx="${rx}" ry="${rx}" ` +
    `fill="${fill}" stroke="${stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

  const label =
    `<text x="${fmt(group.x + 12)}" y="${fmt(group.y + 20)}" ` +
    `fill="${GROUP_LABEL}" font-size="12" font-weight="600" letter-spacing="0.4">` +
    escapeText(group.label) +
    `</text>`;

  return rect + label;
}

// ---------------------------------------------------------------------------
// Edges
// ---------------------------------------------------------------------------

function renderEdge(edge: PositionedEdge): string {
  if (edge.routePoints.length < 2) return '';
  const stroke = edge.color !== undefined ? NODE_FILLS[edge.color as PaletteColor] : DEFAULT_EDGE;
  const dash = dashArrayFor(edge.style);
  const d = pointsToPath(edge.routePoints);

  const markerEndAttr = edge.arrowHead !== 'none' ? ` marker-end="url(#arrow-${edge.arrowHead})"` : '';
  const markerStartAttr =
    edge.arrowTail !== undefined && edge.arrowTail !== 'none' ? ` marker-start="url(#arrow-${edge.arrowTail})"` : '';

  const path =
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.8"` +
    `${dash ? ` stroke-dasharray="${dash}"` : ''}${markerEndAttr}${markerStartAttr}/>`;

  if (edge.label === undefined) return path;

  const mid = midPointOf(edge.routePoints);
  const labelText =
    `<rect x="${fmt(mid.x - labelHalfWidth(edge.label))}" y="${fmt(mid.y - 9)}" ` +
    `width="${fmt(labelHalfWidth(edge.label) * 2)}" height="18" ` +
    `rx="4" fill="${CANVAS_BG}" fill-opacity="0.85"/>` +
    `<text x="${fmt(mid.x)}" y="${fmt(mid.y + 4)}" ` +
    `text-anchor="middle" fill="${EDGE_LABEL}" font-size="11">` +
    escapeText(edge.label) +
    `</text>`;

  return path + labelText;
}

function labelHalfWidth(label: string): number {
  return Math.max(label.length * 3.3 + 6, 12);
}

function pointsToPath(points: readonly { x: number; y: number }[]): string {
  const [first, ...rest] = points;
  const head = `M ${fmt(first!.x)} ${fmt(first!.y)}`;
  const tail = rest.map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`).join(' ');
  return `${head} ${tail}`;
}

function midPointOf(points: readonly { x: number; y: number }[]): { x: number; y: number } {
  // Use the exact midpoint along the polyline length for readability.
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distance(points[i - 1]!, points[i]!);
  }
  const target = total / 2;
  let travelled = 0;
  for (let i = 1; i < points.length; i += 1) {
    const segment = distance(points[i - 1]!, points[i]!);
    if (travelled + segment >= target) {
      const ratio = (target - travelled) / segment;
      return {
        x: points[i - 1]!.x + (points[i]!.x - points[i - 1]!.x) * ratio,
        y: points[i - 1]!.y + (points[i]!.y - points[i - 1]!.y) * ratio,
      };
    }
    travelled += segment;
  }
  return points[points.length - 1]!;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ---------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------

function renderNode(node: PositionedNode): string {
  const fill = NODE_FILLS[node.color ?? 'gray'];
  const shape = renderShape(node, fill);
  const content = renderNodeContent(node);
  return `<g>${shape}${content}</g>`;
}

function renderShape(node: PositionedNode, fill: string): string {
  const { x, y, width, height } = node;
  switch (node.shape) {
    case 'box':
      return (
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(width)}" height="${fmt(height)}" ` +
        `rx="8" ry="8" fill="${fill}" stroke="${fill}" stroke-opacity="0.9"/>`
      );
    case 'pill':
      return (
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(width)}" height="${fmt(height)}" ` +
        `rx="${fmt(height / 2)}" ry="${fmt(height / 2)}" fill="${fill}"/>`
      );
    case 'circle': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const r = Math.min(width, height) / 2;
      return `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="${fill}"/>`;
    }
    case 'diamond': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const points = `${fmt(cx)},${fmt(y)} ${fmt(x + width)},${fmt(cy)} ${fmt(cx)},${fmt(y + height)} ${fmt(x)},${fmt(cy)}`;
      return `<polygon points="${points}" fill="${fill}"/>`;
    }
    case 'hexagon': {
      // Regular hexagon oriented with flat top/bottom.
      const cy = y + height / 2;
      const inset = height / 2;
      const points =
        `${fmt(x + inset)},${fmt(y)} ${fmt(x + width - inset)},${fmt(y)} ` +
        `${fmt(x + width)},${fmt(cy)} ${fmt(x + width - inset)},${fmt(y + height)} ` +
        `${fmt(x + inset)},${fmt(y + height)} ${fmt(x)},${fmt(cy)}`;
      return `<polygon points="${points}" fill="${fill}"/>`;
    }
    case 'cylinder': {
      const ellipseRy = Math.min(10, height * 0.15);
      const top = `<ellipse cx="${fmt(x + width / 2)}" cy="${fmt(y + ellipseRy)}" rx="${fmt(width / 2)}" ry="${fmt(ellipseRy)}" fill="${fill}"/>`;
      const body =
        `<rect x="${fmt(x)}" y="${fmt(y + ellipseRy)}" width="${fmt(width)}" height="${fmt(height - ellipseRy * 2)}" fill="${fill}"/>`;
      const bottom = `<path d="M ${fmt(x)} ${fmt(y + height - ellipseRy)} A ${fmt(width / 2)} ${fmt(ellipseRy)} 0 0 0 ${fmt(x + width)} ${fmt(y + height - ellipseRy)} L ${fmt(x + width)} ${fmt(y + height - ellipseRy)}" fill="${fill}"/>`;
      const bottomEllipse = `<ellipse cx="${fmt(x + width / 2)}" cy="${fmt(y + height - ellipseRy)}" rx="${fmt(width / 2)}" ry="${fmt(ellipseRy)}" fill="${fill}" fill-opacity="0.85"/>`;
      return top + body + bottom + bottomEllipse;
    }
  }
}

function renderNodeContent(node: PositionedNode): string {
  const { x, y, width, height } = node;
  const centerX = x + width / 2;
  const parts: string[] = [];

  let textY = y + 24;
  if (node.icon !== undefined && ICON_PATHS[node.icon] !== undefined) {
    const iconSize = 16;
    const iconX = centerX - iconSize / 2;
    parts.push(
      `<g transform="translate(${fmt(iconX)} ${fmt(y + 8)})" ` +
        `fill="none" stroke="${NODE_TEXT}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
        `<svg viewBox="0 0 24 24" width="${iconSize}" height="${iconSize}">${ICON_PATHS[node.icon]}</svg>` +
        `</g>`,
    );
    textY = y + 34;
  }

  parts.push(
    `<text x="${fmt(centerX)}" y="${fmt(textY)}" text-anchor="middle" ` +
      `fill="${NODE_TEXT}" font-size="13" font-weight="600">` +
      escapeText(node.label) +
      `</text>`,
  );

  if (node.sublabel !== undefined) {
    parts.push(
      `<text x="${fmt(centerX)}" y="${fmt(textY + 16)}" text-anchor="middle" ` +
        `fill="${GROUP_LABEL}" font-size="11">` +
        escapeText(node.sublabel) +
        `</text>`,
    );
    textY += 16;
  }

  if (node.annotations !== undefined) {
    node.annotations.forEach((annotation, index) => {
      parts.push(
        `<text x="${fmt(x + 12)}" y="${fmt(textY + 18 + index * 14)}" ` +
          `fill="${NODE_TEXT}" fill-opacity="0.85" font-size="10">` +
          `\u2022 ${escapeText(annotation)}` +
          `</text>`,
      );
    });
  }

  // Bottom border of the node height bounds any overflow, so we clip to
  // height indirectly by keeping text calculations inside the shape.
  void height;

  return parts.join('');
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function dashArrayFor(style: LineStyle): string | undefined {
  switch (style) {
    case 'solid':
      return undefined;
    case 'dashed':
      return '6 4';
    case 'dotted':
      return '2 4';
  }
}

function fmt(value: number): string {
  // Three decimals is plenty for SVG precision and keeps the output compact.
  return Number.isInteger(value) ? value.toString() : value.toFixed(3);
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(text: string): string {
  return escapeText(text).replace(/"/g, '&quot;');
}

// Re-export for consumers that want to explicitly reference the edge colour
// helper from this module.
export type { EdgeColor };
