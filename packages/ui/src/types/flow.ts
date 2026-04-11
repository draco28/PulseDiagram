/**
 * Data types attached to React Flow nodes and edges for Pulse Diagram.
 *
 * React Flow is generic over a `data` object per node/edge and requires
 * that object to be assignable to `Record<string, unknown>`. We express
 * that with an index signature alongside our typed fields so components
 * can still narrow via the `kind` discriminator.
 */

import type {
  ArrowType,
  EdgeColor,
  EndpointRef,
  IconId,
  LineStyle,
  NodeShape,
  PaletteColor,
} from '@pulse-diagram/core';

export type NodeData = {
  kind: 'node';
  label: string;
  shape: NodeShape;
  icon?: IconId;
  color?: PaletteColor;
  sublabel?: string;
  annotations?: readonly string[];
  [key: string]: unknown;
};

export type GroupData = {
  kind: 'group';
  label: string;
  color?: PaletteColor;
  style: LineStyle;
  [key: string]: unknown;
};

export type FlowNodeData = NodeData | GroupData;

export type EdgeData = {
  label?: string;
  style: LineStyle;
  arrowHead: ArrowType;
  arrowTail?: ArrowType;
  color?: EdgeColor;
  from: EndpointRef;
  to: EndpointRef;
  [key: string]: unknown;
};

/** Custom node types our React Flow instance registers. */
export type FlowNodeType = 'custom' | 'group';
