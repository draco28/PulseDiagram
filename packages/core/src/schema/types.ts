/**
 * Core schema types for Pulse Diagram.
 *
 * Zod schemas are the source of truth; TypeScript types are inferred via
 * `z.infer<>`. Everything downstream (validation, layout, export) builds on
 * these definitions.
 *
 * See spec sections 3.1 (Core Types) and 3.2 (Color Palette).
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export const PaletteColorSchema = z.enum([
  'red',
  'blue',
  'green',
  'purple',
  'orange',
  'yellow',
  'gray',
  'cyan',
  'pink',
]);

/**
 * Edge colors are intentionally aligned with palette colors. The spec scoped
 * edge colors to 6 values, but the included fixtures use all 9, so we treat
 * them uniformly here to keep the schema self-consistent.
 */
export const EdgeColorSchema = PaletteColorSchema;

export const NodeShapeSchema = z.enum(['box', 'cylinder', 'diamond', 'hexagon', 'pill', 'circle']);

export const ArrowTypeSchema = z.enum(['arrow', 'diamond', 'circle', 'none']);

export const DirectionSchema = z.enum(['TB', 'BT', 'LR', 'RL']);

export const LineStyleSchema = z.enum(['solid', 'dashed', 'dotted']);

export const IconIdSchema = z.enum([
  // Infrastructure
  'server',
  'database',
  'queue',
  'cache',
  'container',
  'cloud',
  'gateway',
  'storage',
  // Networking & Integration
  'api',
  'webhook',
  'connector',
  'stream',
  // AI & Agents
  'agent',
  'brain',
  'model',
  'prompt',
  // Data & Knowledge
  'graph',
  'table',
  'document',
  'search',
  'chart',
  // Security & Config
  'lock',
  'key',
  'config',
  'shield',
  // Process & Flow
  'cpu',
  'timer',
  'trigger',
  'workflow',
  'filter',
  // Interface
  'user',
  'dashboard',
  'terminal',
  'mobile',
  'notification',
  // General
  'folder',
  'link',
  'flag',
  'tool',
]);

// ---------------------------------------------------------------------------
// Endpoint reference (discriminated union for node vs group targeting)
// ---------------------------------------------------------------------------

export const EndpointRefSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('node'), id: z.string().min(1) }),
  z.object({ type: z.literal('group'), id: z.string().min(1) }),
]);

// ---------------------------------------------------------------------------
// Node
// ---------------------------------------------------------------------------

export const NodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  group: z.string().min(1).optional(),

  shape: NodeShapeSchema,
  icon: IconIdSchema.optional(),
  color: PaletteColorSchema.optional(),
  sublabel: z.string().optional(),
  annotations: z.array(z.string()).optional(),

  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
});

// ---------------------------------------------------------------------------
// Edge
// ---------------------------------------------------------------------------

export const EdgeSchema = z.object({
  id: z.string().min(1).optional(),
  from: EndpointRefSchema,
  to: EndpointRefSchema,
  label: z.string().optional(),

  style: LineStyleSchema,
  arrowHead: ArrowTypeSchema,
  arrowTail: ArrowTypeSchema.optional(),
  color: EdgeColorSchema.optional(),

  weight: z.number().optional(),
});

// ---------------------------------------------------------------------------
// Group
// ---------------------------------------------------------------------------

export const GroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  parent: z.string().min(1).optional(),
  order: z.number().int(),

  color: PaletteColorSchema.optional(),
  style: LineStyleSchema,

  direction: DirectionSchema.optional(),
});

// ---------------------------------------------------------------------------
// Diagram
// ---------------------------------------------------------------------------

export const DiagramSchemaSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  direction: DirectionSchema,

  nodes: z.array(NodeSchema),
  edges: z.array(EdgeSchema),
  groups: z.array(GroupSchema),
});

// ---------------------------------------------------------------------------
// Inferred TypeScript types
// ---------------------------------------------------------------------------

export type PaletteColor = z.infer<typeof PaletteColorSchema>;
export type EdgeColor = z.infer<typeof EdgeColorSchema>;
export type NodeShape = z.infer<typeof NodeShapeSchema>;
export type ArrowType = z.infer<typeof ArrowTypeSchema>;
export type Direction = z.infer<typeof DirectionSchema>;
export type LineStyle = z.infer<typeof LineStyleSchema>;
export type IconId = z.infer<typeof IconIdSchema>;
export type EndpointRef = z.infer<typeof EndpointRefSchema>;
export type Node = z.infer<typeof NodeSchema>;
export type Edge = z.infer<typeof EdgeSchema>;
export type Group = z.infer<typeof GroupSchema>;
export type DiagramSchema = z.infer<typeof DiagramSchemaSchema>;
