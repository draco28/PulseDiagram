/**
 * WebSocket protocol types.
 *
 * See spec section 6.8 — these are the typed messages that flow across
 * the WebSocket between the server and the browser UI.
 */

import type { DiagramSchema, Edge, Group, Node as DiagramNode } from '@pulse-diagram/core';
import type { Project } from '../store/types.js';

// ---------------------------------------------------------------------------
// Server -> Browser
// ---------------------------------------------------------------------------

export type WSMessage =
  | {
      type: 'diagram_created';
      projectId: string;
      diagramId: string;
      schema: DiagramSchema;
    }
  | { type: 'diagram_updated'; diagramId: string; schema: DiagramSchema }
  | { type: 'diagram_deleted'; diagramId: string }
  | { type: 'project_created'; project: Project }
  | { type: 'project_deleted'; projectId: string }
  | {
      type: 'navigate';
      target: 'dashboard' | 'project' | 'diagram';
      projectId?: string;
      diagramId?: string;
    };

// ---------------------------------------------------------------------------
// Browser -> Server
// ---------------------------------------------------------------------------

export type WSClientMessage =
  | { type: 'node_updated'; diagramId: string; nodeId: string; changes: Partial<DiagramNode> }
  | { type: 'edge_updated'; diagramId: string; edgeId: string; changes: Partial<Edge> }
  | { type: 'group_updated'; diagramId: string; groupId: string; changes: Partial<Group> }
  | { type: 'node_moved'; diagramId: string; nodeId: string; x: number; y: number }
  | { type: 'relayout'; diagramId: string }
  | { type: 'export_request'; diagramId: string; format: 'svg' | 'png' | 'pdf' | 'json' };
