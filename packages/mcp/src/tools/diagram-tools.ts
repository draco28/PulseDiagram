/**
 * MCP tools for diagram CRUD.
 *
 * Each tool validates input with Zod, delegates to the store and core
 * engines (validate, layout, thumbnail, export), persists results, and
 * broadcasts an event over the WebSocket bridge.
 *
 * See spec §5.2 (Diagram CRUD Tools).
 */

import { z } from 'zod';
import {
  DiagramSchemaSchema,
  generateThumbnail,
  validate,
  type DiagramSchema,
} from '@pulse-diagram/core';
import { ToolError } from '../server/errors.js';
import type { ToolDefinition } from '../server/types.js';
import { applyOperations, type DiagramOperation } from './operations.js';

// ---------------------------------------------------------------------------
// Shared Zod pieces
// ---------------------------------------------------------------------------

const OperationSchema: z.ZodType<DiagramOperation> = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('add_node'),
    data: z.record(z.string(), z.unknown()),
  }),
  z.object({
    op: z.literal('update_node'),
    data: z.object({ id: z.string() }).passthrough(),
  }),
  z.object({
    op: z.literal('remove_node'),
    data: z.object({ id: z.string() }),
  }),
  z.object({
    op: z.literal('add_edge'),
    data: z.record(z.string(), z.unknown()),
  }),
  z.object({
    op: z.literal('update_edge'),
    data: z.object({ id: z.string() }).passthrough(),
  }),
  z.object({
    op: z.literal('remove_edge'),
    data: z.object({ id: z.string() }),
  }),
  z.object({
    op: z.literal('add_group'),
    data: z.record(z.string(), z.unknown()),
  }),
  z.object({
    op: z.literal('update_group'),
    data: z.object({ id: z.string() }).passthrough(),
  }),
  z.object({
    op: z.literal('remove_group'),
    data: z.object({ id: z.string() }),
  }),
]) as unknown as z.ZodType<DiagramOperation>;

// ---------------------------------------------------------------------------
// create_diagram
// ---------------------------------------------------------------------------

const createDiagramShape = {
  projectId: z.string().min(1).describe('Project ID to create the diagram in'),
  schema: z.unknown().describe('Full DiagramSchema object with nodes, edges, groups'),
} satisfies z.ZodRawShape;

export const createDiagramTool: ToolDefinition<typeof createDiagramShape> = {
  name: 'create_diagram',
  description:
    'Create a new architecture diagram from a schema. The diagram will appear immediately in the browser UI.',
  inputShape: createDiagramShape,
  handler: async (input, ctx) => {
    const project = await ctx.projects.get(input.projectId);
    if (project === undefined) {
      throw new ToolError('project_not_found', `Project "${input.projectId}" does not exist`);
    }

    const parsed = parseSchema(input.schema);

    const validation = validate(parsed);
    if (!validation.valid) {
      throw new ToolError(
        'validation_error',
        `Schema validation failed: ${validation.errors[0] ?? 'unknown error'}`,
        validation.errors,
      );
    }

    const thumbnail = await generateThumbnail(parsed);
    const diagram = await ctx.diagrams.create({
      projectId: input.projectId,
      title: parsed.title,
      ...(parsed.description !== undefined && { description: parsed.description }),
      schema: parsed,
      thumbnail,
    });

    ctx.bridge.broadcast({
      type: 'diagram_created',
      projectId: input.projectId,
      diagramId: diagram.id,
      schema: parsed,
    });

    return {
      diagramId: diagram.id,
      projectId: input.projectId,
      nodeCount: parsed.nodes.length,
      edgeCount: parsed.edges.length,
      groupCount: parsed.groups.length,
      warnings: validation.warnings,
    };
  },
};

// ---------------------------------------------------------------------------
// update_diagram
// ---------------------------------------------------------------------------

const updateDiagramShape = {
  diagramId: z.string().min(1),
  operations: z.array(OperationSchema).min(1),
} satisfies z.ZodRawShape;

export const updateDiagramTool: ToolDefinition<typeof updateDiagramShape> = {
  name: 'update_diagram',
  description:
    'Apply incremental changes to an existing diagram. Operations are applied in order.',
  inputShape: updateDiagramShape,
  handler: async (input, ctx) => {
    const existing = await ctx.diagrams.get(input.diagramId);
    if (existing === undefined) {
      throw new ToolError('diagram_not_found', `Diagram "${input.diagramId}" does not exist`);
    }

    const opResult = applyOperations(existing.schema, input.operations);
    const validation = validate(opResult.schema);

    if (validation.valid) {
      const thumbnail = await generateThumbnail(opResult.schema);
      await ctx.diagrams.update(input.diagramId, {
        schema: opResult.schema,
        thumbnail,
      });
      ctx.bridge.broadcast({
        type: 'diagram_updated',
        diagramId: input.diagramId,
        schema: opResult.schema,
      });
    }

    return {
      applied: opResult.applied,
      failed: opResult.failed,
      errors: [...opResult.errors, ...(validation.valid ? [] : validation.errors)],
      warnings: validation.warnings,
    };
  },
};

// ---------------------------------------------------------------------------
// get_diagram_state
// ---------------------------------------------------------------------------

const getDiagramStateShape = {
  diagramId: z.string().min(1),
  include: z.enum(['schema', 'summary', 'both']).optional().default('both'),
} satisfies z.ZodRawShape;

export const getDiagramStateTool: ToolDefinition<typeof getDiagramStateShape> = {
  name: 'get_diagram_state',
  description: 'Returns the current diagram schema, including any manual edits made in the UI.',
  inputShape: getDiagramStateShape,
  handler: async (input, ctx) => {
    const diagram = await ctx.diagrams.get(input.diagramId);
    if (diagram === undefined) {
      throw new ToolError('diagram_not_found', `Diagram "${input.diagramId}" does not exist`);
    }

    const mode = input.include ?? 'both';
    const summary = buildSummary(diagram.schema);

    if (mode === 'summary') return { summary };
    if (mode === 'schema') return { schema: diagram.schema };
    return { summary, schema: diagram.schema };
  },
};

// ---------------------------------------------------------------------------
// list_diagrams
// ---------------------------------------------------------------------------

const listDiagramsShape = {
  projectId: z.string().min(1),
} satisfies z.ZodRawShape;

export const listDiagramsTool: ToolDefinition<typeof listDiagramsShape> = {
  name: 'list_diagrams',
  description: 'List all diagrams within a project.',
  inputShape: listDiagramsShape,
  handler: async (input, ctx) => {
    const project = await ctx.projects.get(input.projectId);
    if (project === undefined) {
      throw new ToolError('project_not_found', `Project "${input.projectId}" does not exist`);
    }
    const diagrams = await ctx.diagrams.listByProject(input.projectId);
    return {
      diagrams: diagrams.map((d) => ({
        id: d.id,
        title: d.title,
        nodeCount: d.schema.nodes.length,
        updatedAt: d.updatedAt,
      })),
    };
  },
};

// ---------------------------------------------------------------------------
// delete_diagram
// ---------------------------------------------------------------------------

const deleteDiagramShape = {
  diagramId: z.string().min(1),
} satisfies z.ZodRawShape;

export const deleteDiagramTool: ToolDefinition<typeof deleteDiagramShape> = {
  name: 'delete_diagram',
  description: 'Delete a diagram. This is irreversible.',
  inputShape: deleteDiagramShape,
  handler: async (input, ctx) => {
    const existing = await ctx.diagrams.get(input.diagramId);
    if (existing === undefined) {
      throw new ToolError('diagram_not_found', `Diagram "${input.diagramId}" does not exist`);
    }
    await ctx.diagrams.delete(input.diagramId);
    ctx.bridge.broadcast({ type: 'diagram_deleted', diagramId: input.diagramId });
    return { deleted: true };
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseSchema(input: unknown): DiagramSchema {
  const parsed = DiagramSchemaSchema.safeParse(input);
  if (!parsed.success) {
    throw new ToolError(
      'validation_error',
      'Schema failed to parse',
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  return parsed.data;
}

interface DiagramSummary {
  readonly nodeCount: number;
  readonly edgeCount: number;
  readonly groupCount: number;
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly groupIds: readonly string[];
}

function buildSummary(schema: DiagramSchema): DiagramSummary {
  return {
    nodeCount: schema.nodes.length,
    edgeCount: schema.edges.length,
    groupCount: schema.groups.length,
    nodeIds: schema.nodes.map((n) => n.id),
    edgeIds: schema.edges.map((e, i) => e.id ?? `edge-${i}`),
    groupIds: schema.groups.map((g) => g.id),
  };
}

// ---------------------------------------------------------------------------
// Aggregate
// ---------------------------------------------------------------------------

export const diagramTools: ReadonlyArray<ToolDefinition<z.ZodRawShape>> = [
  createDiagramTool as unknown as ToolDefinition<z.ZodRawShape>,
  updateDiagramTool as unknown as ToolDefinition<z.ZodRawShape>,
  getDiagramStateTool as unknown as ToolDefinition<z.ZodRawShape>,
  listDiagramsTool as unknown as ToolDefinition<z.ZodRawShape>,
  deleteDiagramTool as unknown as ToolDefinition<z.ZodRawShape>,
];
