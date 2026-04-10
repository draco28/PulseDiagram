/**
 * Output types for the layout engine.
 *
 * After running {@link layoutDiagram} on a {@link DiagramSchema}, the
 * returned `LayoutResult` carries positions and dimensions for every node,
 * edge, and group — ready for rendering.
 */

import type {
  ArrowType,
  EdgeColor,
  EndpointRef,
  IconId,
  LineStyle,
  NodeShape,
  PaletteColor,
} from '../schema/types.js';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface PositionedNode {
  readonly id: string;
  readonly label: string;
  readonly group?: string;
  readonly shape: NodeShape;
  readonly icon?: IconId;
  readonly color?: PaletteColor;
  readonly sublabel?: string;
  readonly annotations?: readonly string[];

  /** Top-left corner relative to the diagram origin. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PositionedEdge {
  readonly id: string;
  readonly from: EndpointRef;
  readonly to: EndpointRef;
  readonly label?: string;
  readonly style: LineStyle;
  readonly arrowHead: ArrowType;
  readonly arrowTail?: ArrowType;
  readonly color?: EdgeColor;

  /** Route points; at least 2 (source + target). */
  readonly routePoints: readonly Point[];
}

export interface PositionedGroup {
  readonly id: string;
  readonly label: string;
  readonly parent?: string;
  readonly order: number;
  readonly color?: PaletteColor;
  readonly style: LineStyle;

  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LayoutResult {
  readonly nodes: readonly PositionedNode[];
  readonly edges: readonly PositionedEdge[];
  readonly groups: readonly PositionedGroup[];

  /** Total diagram dimensions (useful for viewBox calculations). */
  readonly width: number;
  readonly height: number;
}
