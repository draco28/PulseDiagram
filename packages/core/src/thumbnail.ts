/**
 * Thumbnail generation.
 *
 * Produces a fixed-size simplified SVG preview of a diagram — no text, no
 * icons, no arrow markers. Used for dashboard cards where the goal is
 * instant visual recognition, not readability.
 *
 * The approach is "re-use, don't re-implement": run the real layout engine
 * and then render a stripped-down SVG with only coloured shapes and lines.
 *
 * See spec section 4.3 (Thumbnail Generation).
 */

import { CANVAS_BG, DEFAULT_EDGE, GROUP_BG, GROUP_BORDER, NODE_FILLS } from './palette.js';
import { layoutDiagram } from './layout/elk-layout.js';
import type {
  LayoutResult,
  PositionedEdge,
  PositionedGroup,
  PositionedNode,
} from './layout/types.js';
import type { DiagramSchema, PaletteColor } from './schema/types.js';

export const DEFAULT_THUMBNAIL_WIDTH = 300;
export const DEFAULT_THUMBNAIL_HEIGHT = 200;
const THUMBNAIL_PADDING = 8;

export interface ThumbnailOptions {
  readonly width?: number;
  readonly height?: number;
}

export async function generateThumbnail(
  schema: DiagramSchema,
  options: ThumbnailOptions = {},
): Promise<string> {
  const layout = await layoutDiagram(schema);
  const width = options.width ?? DEFAULT_THUMBNAIL_WIDTH;
  const height = options.height ?? DEFAULT_THUMBNAIL_HEIGHT;

  return renderThumbnail(layout, width, height);
}

function renderThumbnail(layout: LayoutResult, width: number, height: number): string {
  const { scale, offsetX, offsetY } = computeFitTransform(layout, width, height);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
  );
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${CANVAS_BG}"/>`);
  parts.push(`<g transform="translate(${offsetX} ${offsetY}) scale(${fmt(scale)})">`);

  for (const group of sortGroupsByDepth(layout.groups)) {
    parts.push(renderMiniGroup(group));
  }
  for (const edge of layout.edges) {
    parts.push(renderMiniEdge(edge));
  }
  for (const node of layout.nodes) {
    parts.push(renderMiniNode(node));
  }

  parts.push(`</g>`);
  parts.push(`</svg>`);
  return parts.join('');
}

// ---------------------------------------------------------------------------
// Fit transform
// ---------------------------------------------------------------------------

interface FitTransform {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

function computeFitTransform(layout: LayoutResult, width: number, height: number): FitTransform {
  if (layout.width === 0 || layout.height === 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const availableWidth = width - THUMBNAIL_PADDING * 2;
  const availableHeight = height - THUMBNAIL_PADDING * 2;
  const scale = Math.min(availableWidth / layout.width, availableHeight / layout.height);

  const scaledWidth = layout.width * scale;
  const scaledHeight = layout.height * scale;

  return {
    scale,
    offsetX: (width - scaledWidth) / 2,
    offsetY: (height - scaledHeight) / 2,
  };
}

// ---------------------------------------------------------------------------
// Minimal element rendering
// ---------------------------------------------------------------------------

function sortGroupsByDepth(groups: readonly PositionedGroup[]): PositionedGroup[] {
  const depth = new Map<string, number>();
  const byId = new Map(groups.map((g) => [g.id, g]));
  const compute = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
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

function renderMiniGroup(group: PositionedGroup): string {
  const colour: PaletteColor = group.color ?? 'gray';
  return (
    `<rect x="${fmt(group.x)}" y="${fmt(group.y)}" ` +
    `width="${fmt(group.width)}" height="${fmt(group.height)}" ` +
    `rx="6" fill="${GROUP_BG[colour]}" stroke="${GROUP_BORDER[colour]}" stroke-width="2"/>`
  );
}

function renderMiniEdge(edge: PositionedEdge): string {
  if (edge.routePoints.length < 2) return '';
  const colour = edge.color !== undefined ? NODE_FILLS[edge.color as PaletteColor] : DEFAULT_EDGE;
  const [first, ...rest] = edge.routePoints;
  const d = `M ${fmt(first!.x)} ${fmt(first!.y)} ` + rest.map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`).join(' ');
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="2" stroke-opacity="0.8"/>`;
}

function renderMiniNode(node: PositionedNode): string {
  const fill = NODE_FILLS[node.color ?? 'gray'];
  const { x, y, width, height } = node;
  switch (node.shape) {
    case 'box':
    case 'pill':
      return (
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(width)}" height="${fmt(height)}" ` +
        `rx="${fmt(Math.min(width, height) / 4)}" fill="${fill}"/>`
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
      return (
        `<polygon points="${fmt(cx)},${fmt(y)} ${fmt(x + width)},${fmt(cy)} ${fmt(cx)},${fmt(y + height)} ${fmt(x)},${fmt(cy)}" ` +
        `fill="${fill}"/>`
      );
    }
    case 'hexagon': {
      const cy = y + height / 2;
      const inset = height / 2;
      return (
        `<polygon points="${fmt(x + inset)},${fmt(y)} ${fmt(x + width - inset)},${fmt(y)} ` +
        `${fmt(x + width)},${fmt(cy)} ${fmt(x + width - inset)},${fmt(y + height)} ` +
        `${fmt(x + inset)},${fmt(y + height)} ${fmt(x)},${fmt(cy)}" fill="${fill}"/>`
      );
    }
    case 'cylinder':
      return (
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(width)}" height="${fmt(height)}" ` +
        `rx="8" fill="${fill}"/>`
      );
  }
}

function fmt(value: number): string {
  return Number.isInteger(value) ? value.toString() : value.toFixed(2);
}
