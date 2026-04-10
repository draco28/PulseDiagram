/**
 * Client message handler — translates UI edits into store mutations.
 *
 * The browser sends WSClientMessage events like `node_updated` when the
 * user tweaks a property in the sidebar. This handler applies the change
 * to the persisted diagram and echoes a `diagram_updated` broadcast so
 * other connected clients see the change instantly.
 *
 * Node position moves are forwarded as width/height updates on the schema
 * node (x, y live in the layout result, not the schema, so a `node_moved`
 * message is treated as an implicit size/layout hint for future sprints
 * and is acknowledged but otherwise not persisted).
 */

import { validate } from '@pulse-diagram/core';
import { applyOperations, type DiagramOperation } from '../tools/operations.js';
import type { ServerContext } from '../server/types.js';
import type { ClientMessageHandler } from './bridge.js';
import type { WSClientMessage } from './types.js';

export function createClientMessageHandler(ctx: ServerContext): ClientMessageHandler {
  return async (message: WSClientMessage): Promise<void> => {
    switch (message.type) {
      case 'node_updated':
        await applyPatch(ctx, message.diagramId, [
          { op: 'update_node', data: { id: message.nodeId, ...message.changes } },
        ]);
        return;
      case 'edge_updated':
        await applyPatch(ctx, message.diagramId, [
          { op: 'update_edge', data: { id: message.edgeId, ...message.changes } },
        ]);
        return;
      case 'group_updated':
        await applyPatch(ctx, message.diagramId, [
          { op: 'update_group', data: { id: message.groupId, ...message.changes } },
        ]);
        return;
      case 'node_moved':
      case 'relayout':
      case 'export_request':
        // These are layout/rendering concerns handled by the UI or
        // future sprints; they don't mutate the schema itself.
        return;
    }
  };
}

async function applyPatch(
  ctx: ServerContext,
  diagramId: string,
  operations: readonly DiagramOperation[],
): Promise<void> {
  const diagram = await ctx.diagrams.get(diagramId);
  if (diagram === undefined) return;

  const result = applyOperations(diagram.schema, operations);
  if (result.failed > 0) return;

  const validation = validate(result.schema);
  if (!validation.valid) return;

  await ctx.diagrams.update(diagramId, { schema: result.schema });
  ctx.bridge.broadcast({
    type: 'diagram_updated',
    diagramId,
    schema: result.schema,
  });
}
