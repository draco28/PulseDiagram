/**
 * MCP tools for project management.
 *
 * Each tool is a {@link ToolDefinition} with:
 *   - a descriptive name and prose the AI agent can reason about,
 *   - a Zod input shape that the MCP SDK validates before the handler runs,
 *   - a pure handler function that returns a plain object suitable for
 *     JSON serialization.
 *
 * Mutations broadcast WebSocket events so the browser UI can update in
 * real time. See spec §5.1 and §6.8.
 */

import { z } from 'zod';
import { ToolError } from '../server/errors.js';
import type { ServerContext, ToolDefinition } from '../server/types.js';

// ---------------------------------------------------------------------------
// create_project
// ---------------------------------------------------------------------------

const createProjectShape = {
  name: z.string().min(1).describe("Project name, e.g. 'RCA Accelerator'"),
  description: z.string().optional().describe('Optional project description'),
} satisfies z.ZodRawShape;

export const createProjectTool: ToolDefinition<typeof createProjectShape> = {
  name: 'create_project',
  description: 'Create a new project to organize diagrams.',
  inputShape: createProjectShape,
  handler: async (input, ctx) => {
    const project = await ctx.projects.create({
      name: input.name,
      ...(input.description !== undefined && { description: input.description }),
    });

    ctx.bridge.broadcast({
      type: 'project_created',
      project: {
        id: project.id,
        name: project.name,
        ...(project.description !== undefined && { description: project.description }),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
    });

    return {
      projectId: project.id,
      name: project.name,
      path: project.path,
    };
  },
};

// ---------------------------------------------------------------------------
// list_projects
// ---------------------------------------------------------------------------

const listProjectsShape = {} satisfies z.ZodRawShape;

export const listProjectsTool: ToolDefinition<typeof listProjectsShape> = {
  name: 'list_projects',
  description: 'List all projects with diagram counts and last-updated timestamps.',
  inputShape: listProjectsShape,
  handler: async (_input, ctx) => {
    const projects = await ctx.projects.list();
    return {
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        diagramCount: ctx.diagrams.countByProject(project.id),
        updatedAt: project.updatedAt,
      })),
    };
  },
};

// ---------------------------------------------------------------------------
// delete_project
// ---------------------------------------------------------------------------

const deleteProjectShape = {
  projectId: z.string().min(1).describe('Project ID (slug) to delete'),
} satisfies z.ZodRawShape;

export const deleteProjectTool: ToolDefinition<typeof deleteProjectShape> = {
  name: 'delete_project',
  description: 'Delete a project and all of its diagrams. This is irreversible.',
  inputShape: deleteProjectShape,
  handler: async (input, ctx) => {
    const existing = await ctx.projects.get(input.projectId);
    if (existing === undefined) {
      throw new ToolError('project_not_found', `Project "${input.projectId}" does not exist`);
    }

    const diagramsRemoved = await ctx.diagrams.deleteByProject(input.projectId);
    await ctx.projects.delete(input.projectId);

    ctx.bridge.broadcast({ type: 'project_deleted', projectId: input.projectId });

    return { deleted: true, diagramsRemoved };
  },
};

// ---------------------------------------------------------------------------
// Aggregate
// ---------------------------------------------------------------------------

export const projectTools: ReadonlyArray<ToolDefinition<z.ZodRawShape>> = [
  createProjectTool as unknown as ToolDefinition<z.ZodRawShape>,
  listProjectsTool as unknown as ToolDefinition<z.ZodRawShape>,
  deleteProjectTool as unknown as ToolDefinition<z.ZodRawShape>,
];

// Touch unused param to silence lint in strict configs.
export type _UnusedServerContextRef = ServerContext;
