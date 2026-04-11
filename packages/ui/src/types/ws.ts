/**
 * WebSocket message types — mirror of the ones defined in @pulse-diagram/mcp.
 *
 * We intentionally duplicate the types rather than import from the mcp
 * package because Core/UI must not depend on MCP (see the dependency
 * flow rule: UI → Core ← MCP). This file is the source of truth for
 * what the UI expects to send/receive over the wire.
 *
 * See spec section 6.8.
 */

import type { DiagramSchema, Edge, Group, Node as DiagramNode } from '@pulse-diagram/core';

export interface WireProject {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type WSMessage =
  | {
      type: 'diagram_created';
      projectId: string;
      diagramId: string;
      schema: DiagramSchema;
    }
  | { type: 'diagram_updated'; diagramId: string; schema: DiagramSchema }
  | { type: 'diagram_deleted'; diagramId: string }
  | { type: 'project_created'; project: WireProject }
  | { type: 'project_deleted'; projectId: string }
  | {
      type: 'navigate';
      target: 'dashboard' | 'project' | 'diagram';
      projectId?: string;
      diagramId?: string;
    };

export type WSClientMessage =
  | { type: 'node_updated'; diagramId: string; nodeId: string; changes: Partial<DiagramNode> }
  | { type: 'edge_updated'; diagramId: string; edgeId: string; changes: Partial<Edge> }
  | { type: 'group_updated'; diagramId: string; groupId: string; changes: Partial<Group> }
  | { type: 'node_moved'; diagramId: string; nodeId: string; x: number; y: number }
  | { type: 'relayout'; diagramId: string }
  | { type: 'export_request'; diagramId: string; format: 'svg' | 'png' | 'pdf' | 'json' };
