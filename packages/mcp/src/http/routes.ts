/**
 * REST endpoints for initial browser data load.
 *
 * The browser uses WebSocket for all live updates, but it still needs a
 * few REST calls on page load to hydrate the initial state before the
 * socket is up. These routes expose read-only snapshots of the store.
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import type { ServerContext } from '../server/types.js';

export function createApiRouter(ctx: ServerContext): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', version: '0.1.0' });
  });

  router.get('/projects', async (_req: Request, res: Response) => {
    const projects = await ctx.projects.list();
    res.json({
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        description: project.description,
        diagramCount: ctx.diagrams.countByProject(project.id),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })),
    });
  });

  router.get('/projects/:id', async (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const project = await ctx.projects.get(id);
    if (project === undefined) {
      res.status(404).json({ error: 'project_not_found' });
      return;
    }
    const diagrams = await ctx.diagrams.listByProject(project.id);
    res.json({
      project,
      diagrams: diagrams.map((d) => ({
        id: d.id,
        title: d.title,
        description: d.description,
        nodeCount: d.schema.nodes.length,
        thumbnail: d.thumbnail,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    });
  });

  router.get('/diagrams/:id', async (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const diagram = await ctx.diagrams.get(id);
    if (diagram === undefined) {
      res.status(404).json({ error: 'diagram_not_found' });
      return;
    }
    res.json(diagram);
  });

  return router;
}
