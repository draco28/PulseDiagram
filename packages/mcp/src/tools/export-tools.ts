/**
 * MCP tools for diagram export and import.
 *
 * Sprint 2 scope covers SVG and JSON formats. PNG and PDF are deferred to
 * Sprint 5 polish (they require `resvg-js` and `pdf-lib` integrations).
 * The handler reports this clearly via an `unsupported_format` ToolError.
 *
 * See spec section 5.3 (Export & Import Tools).
 */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { z } from 'zod';
import {
  DiagramSchemaSchema,
  exportSvg,
  generateThumbnail,
  validate,
  type DiagramSchema,
} from '@pulse-diagram/core';
import { ToolError } from '../server/errors.js';
import type { ServerContext, ToolDefinition } from '../server/types.js';

// ---------------------------------------------------------------------------
// export_diagram
// ---------------------------------------------------------------------------

const exportDiagramShape = {
  diagramId: z.string().min(1),
  format: z.enum(['svg', 'png', 'pdf', 'json']),
  outputPath: z.string().optional().describe('File path to write to (absolute or relative)'),
  outputDir: z
    .string()
    .optional()
    .describe('Directory for default-named output when outputPath is omitted'),
} satisfies z.ZodRawShape;

export const exportDiagramTool: ToolDefinition<typeof exportDiagramShape> = {
  name: 'export_diagram',
  description:
    'Export a diagram to a file. Sprint 2 supports svg and json; png/pdf are planned for v1.1.',
  inputShape: exportDiagramShape,
  handler: async (input, ctx) => {
    const diagram = await ctx.diagrams.get(input.diagramId);
    if (diagram === undefined) {
      throw new ToolError('diagram_not_found', `Diagram "${input.diagramId}" does not exist`);
    }

    if (input.format === 'png' || input.format === 'pdf') {
      throw new ToolError(
        'unsupported_format',
        `Export format "${input.format}" is scheduled for a later release (Sprint 5). Use svg or json.`,
      );
    }

    const outputPath = resolveOutputPath(input.outputPath, input.outputDir, input.diagramId, input.format);

    const content = await renderContent(diagram.schema, input.format);
    await writeFile(outputPath, content, 'utf-8');

    return {
      path: outputPath,
      size: Buffer.byteLength(content, 'utf-8'),
      format: input.format,
    };
  },
};

function resolveOutputPath(
  outputPath: string | undefined,
  outputDir: string | undefined,
  diagramId: string,
  format: 'svg' | 'json',
): string {
  if (outputPath !== undefined) {
    return isAbsolute(outputPath) ? outputPath : resolve(process.cwd(), outputPath);
  }
  const filename = `diagram-${diagramId}.${format}`;
  return join(outputDir ?? process.cwd(), filename);
}

async function renderContent(schema: DiagramSchema, format: 'svg' | 'json'): Promise<string> {
  if (format === 'svg') {
    return exportSvg(schema);
  }
  return JSON.stringify(
    {
      schema,
      exportedAt: new Date().toISOString(),
      exporter: 'pulse-diagram@0.1.0',
    },
    null,
    2,
  );
}

// ---------------------------------------------------------------------------
// import_diagram
// ---------------------------------------------------------------------------

const importDiagramShape = {
  projectId: z.string().min(1),
  filePath: z.string().min(1),
} satisfies z.ZodRawShape;

export const importDiagramTool: ToolDefinition<typeof importDiagramShape> = {
  name: 'import_diagram',
  description:
    'Import a diagram from a JSON file into a project. Accepts raw DiagramSchema or a wrapped DiagramFile export.',
  inputShape: importDiagramShape,
  handler: async (input, ctx) => {
    const project = await ctx.projects.get(input.projectId);
    if (project === undefined) {
      throw new ToolError('project_not_found', `Project "${input.projectId}" does not exist`);
    }

    const absolutePath = isAbsolute(input.filePath)
      ? input.filePath
      : resolve(process.cwd(), input.filePath);
    if (!existsSync(absolutePath)) {
      throw new ToolError('filesystem_error', `File does not exist: ${absolutePath}`);
    }

    let raw: string;
    try {
      raw = await readFile(absolutePath, 'utf-8');
    } catch (err) {
      throw new ToolError(
        'filesystem_error',
        `Failed to read file: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new ToolError(
        'validation_error',
        `File is not valid JSON: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const schema = unwrapSchema(parsed);

    const validation = validate(schema);
    if (!validation.valid) {
      throw new ToolError(
        'validation_error',
        `Imported schema failed validation: ${validation.errors[0] ?? 'unknown error'}`,
        validation.errors,
      );
    }

    const thumbnail = await generateThumbnail(schema);
    const diagram = await ctx.diagrams.create({
      projectId: input.projectId,
      title: schema.title,
      ...(schema.description !== undefined && { description: schema.description }),
      schema,
      thumbnail,
    });

    ctx.bridge.broadcast({
      type: 'diagram_created',
      projectId: input.projectId,
      diagramId: diagram.id,
      schema,
    });

    return {
      diagramId: diagram.id,
      title: diagram.title,
      nodeCount: schema.nodes.length,
    };
  },
};

function unwrapSchema(input: unknown): DiagramSchema {
  // Accept both raw DiagramSchema and wrapped exports like
  // `{ schema: DiagramSchema, exportedAt: ... }`.
  const direct = DiagramSchemaSchema.safeParse(input);
  if (direct.success) return direct.data;

  if (typeof input === 'object' && input !== null && 'schema' in input) {
    const wrapped = DiagramSchemaSchema.safeParse((input as { schema: unknown }).schema);
    if (wrapped.success) return wrapped.data;
    throw new ToolError(
      'validation_error',
      'File contains a wrapped schema that failed validation',
      wrapped.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }

  throw new ToolError(
    'validation_error',
    'File does not contain a valid DiagramSchema',
    direct.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  );
}

// ---------------------------------------------------------------------------
// Aggregate
// ---------------------------------------------------------------------------

export const exportTools: ReadonlyArray<ToolDefinition<z.ZodRawShape>> = [
  exportDiagramTool as unknown as ToolDefinition<z.ZodRawShape>,
  importDiagramTool as unknown as ToolDefinition<z.ZodRawShape>,
];

// Touch `ServerContext` to keep the import graph stable for tools that
// only need the type.
export type _UnusedContextRef = ServerContext;
