/**
 * Full-screen React Flow canvas for a single diagram.
 *
 * On mount (or when the diagram ID changes) we fetch the diagram from
 * REST, run it through the core layout engine, and bridge the result
 * into React Flow's node/edge format. Live updates flow through the
 * WebSocket into `currentDiagram` and drive a re-layout.
 *
 * Sprint 3 scope: read-only render, pan/zoom, minimap toggle, back
 * navigation. Interactive editing (sidebar, drag persistence, export)
 * arrives in Sprint 4.
 */

import { useEffect, useMemo, useState, type ReactElement } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge as RfEdge,
  type Node as RfNode,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layoutDiagram, NODE_FILLS, type PaletteColor } from '@pulse-diagram/core';
import { useStore, type DiagramFull } from '../state/store.js';
import { getDiagram } from '../hooks/useApi.js';
import { elkToReactFlow } from '../layout/elk-react.js';
import { CustomNode } from './nodes/CustomNode.js';
import { GroupNode } from './nodes/GroupNode.js';
import { CustomEdge } from './edges/CustomEdge.js';
import { EdgeMarkerDefs } from './edges/markers.js';
import { Toolbar } from './Toolbar.js';
import type { EdgeData, FlowNodeData, NodeData } from '../types/flow.js';
import styles from './DiagramCanvas.module.css';

const NODE_TYPES = {
  custom: CustomNode,
  group: GroupNode,
};
const EDGE_TYPES = {
  custom: CustomEdge,
};

export interface DiagramCanvasProps {
  readonly diagramId: string;
  readonly projectId: string;
}

export function DiagramCanvas({ diagramId, projectId }: DiagramCanvasProps): ReactElement {
  const currentDiagram = useStore((state) => state.currentDiagram);
  const setCurrentDiagram = useStore((state) => state.setCurrentDiagram);
  const minimapVisible = useStore((state) => state.minimapVisible);

  // Fetch the diagram on mount and whenever the route changes.
  useEffect(() => {
    let cancelled = false;
    getDiagram(diagramId)
      .then((diagram) => {
        if (!cancelled) setCurrentDiagram(diagram);
      })
      .catch(() => {
        if (!cancelled) setCurrentDiagram(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [diagramId, setCurrentDiagram]);

  if (currentDiagram === undefined || currentDiagram.id !== diagramId) {
    return (
      <section className={styles.page}>
        <Toolbar projectId={projectId} diagramTitle="Loading…" nodeCount={0} />
        <div className={styles.loading}>Loading diagram…</div>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <Toolbar
        projectId={projectId}
        diagramTitle={currentDiagram.title}
        nodeCount={currentDiagram.schema.nodes.length}
      />
      <div className={styles.canvasContainer}>
        <EdgeMarkerDefs />
        <ReactFlowProvider>
          <DiagramFlow diagram={currentDiagram} minimapVisible={minimapVisible} />
        </ReactFlowProvider>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Inner component: runs layout + hands off to React Flow
// ---------------------------------------------------------------------------

interface DiagramFlowProps {
  readonly diagram: DiagramFull;
  readonly minimapVisible: boolean;
}

function DiagramFlow({ diagram, minimapVisible }: DiagramFlowProps): ReactElement {
  const [nodes, setNodes] = useState<RfNode<FlowNodeData>[]>([]);
  const [edges, setEdges] = useState<RfEdge<EdgeData>[]>([]);

  useEffect(() => {
    let cancelled = false;
    layoutDiagram(diagram.schema)
      .then((layout) => {
        if (cancelled) return;
        const graph = elkToReactFlow(layout);
        setNodes([...graph.nodes]);
        setEdges([...graph.edges]);
      })
      .catch(() => {
        if (cancelled) return;
        setNodes([]);
        setEdges([]);
      });
    return () => {
      cancelled = true;
    };
  }, [diagram]);

  const minimapNodeColor = useMemo(
    () => (node: RfNode<FlowNodeData>) => {
      if (node.data.kind === 'node') {
        const color: PaletteColor = (node.data as NodeData).color ?? 'gray';
        return NODE_FILLS[color];
      }
      return '#30363D';
    },
    [],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      edgeTypes={EDGE_TYPES}
      fitView
      minZoom={0.1}
      maxZoom={4}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
      <Controls showInteractive={false} />
      {minimapVisible && <MiniMap pannable zoomable nodeColor={minimapNodeColor} />}
    </ReactFlow>
  );
}
