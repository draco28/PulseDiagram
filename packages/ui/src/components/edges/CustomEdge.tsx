/**
 * Custom React Flow edge component.
 *
 * Renders an edge as a smooth step path with:
 *   - stroke-dasharray per line style (solid / dashed / dotted)
 *   - marker-start and marker-end for arrow head/tail (arrow, diamond, circle, none)
 *   - a mid-point label with semi-transparent background
 *
 * Colors come from @pulse-diagram/core's palette, defaulting to the
 * muted edge color when not specified.
 *
 * See spec section 6.6 (Custom React Flow Edges).
 */

import { memo, type ReactElement } from 'react';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import { DEFAULT_EDGE, NODE_FILLS, type LineStyle, type PaletteColor } from '@pulse-diagram/core';
import type { EdgeData } from '../../types/flow.js';
import { MARKER_IDS } from './markers.js';
import styles from './CustomEdge.module.css';

function CustomEdgeComponent(props: EdgeProps): ReactElement {
  const data = props.data as EdgeData | undefined;
  const style = data?.style ?? 'solid';
  const color = data?.color !== undefined ? NODE_FILLS[data.color as PaletteColor] : DEFAULT_EDGE;

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    targetX: props.targetX,
    targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
    borderRadius: 10,
  });

  const markerEnd =
    data?.arrowHead !== undefined && data.arrowHead !== 'none'
      ? `url(#${markerIdFor(data.arrowHead)})`
      : undefined;
  const markerStart =
    data?.arrowTail !== undefined && data.arrowTail !== 'none'
      ? `url(#${markerIdFor(data.arrowTail)})`
      : undefined;

  const pathStyle: React.CSSProperties = {
    stroke: color,
    strokeDasharray: dashArrayFor(style),
    color,
  };

  return (
    <g data-edge-id={props.id} data-style={style}>
      <BaseEdge
        id={props.id}
        path={edgePath}
        className={styles.path}
        style={pathStyle}
        {...(markerEnd !== undefined && { markerEnd })}
        {...(markerStart !== undefined && { markerStart })}
      />
      {data?.label !== undefined && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
            }}
          >
            <span
              data-edge-label
              style={{
                background: 'rgba(13, 17, 23, 0.85)',
                color: 'var(--edge-label)',
                fontSize: '11px',
                padding: '2px 6px',
                borderRadius: '4px',
                whiteSpace: 'nowrap',
              }}
            >
              {data.label}
            </span>
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

function dashArrayFor(style: LineStyle): string | undefined {
  switch (style) {
    case 'solid':
      return undefined;
    case 'dashed':
      return '6 4';
    case 'dotted':
      return '2 4';
  }
}

function markerIdFor(arrow: 'arrow' | 'diamond' | 'circle' | 'none'): string {
  switch (arrow) {
    case 'arrow':
      return MARKER_IDS.arrow;
    case 'diamond':
      return MARKER_IDS.diamond;
    case 'circle':
      return MARKER_IDS.circle;
    case 'none':
      return MARKER_IDS.none;
  }
}

export const CustomEdge = memo(CustomEdgeComponent);
