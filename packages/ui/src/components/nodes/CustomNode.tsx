/**
 * Custom React Flow node component.
 *
 * Renders one of six shapes as an inline SVG background, with icon,
 * label, sublabel, and annotations composed on top as HTML. Uses
 * React.memo to prevent re-renders when unrelated parts of the Zustand
 * store change.
 *
 * See spec section 6.5 (Custom React Flow Nodes).
 */

import { memo, useMemo, type ReactElement } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ICON_PATHS, NODE_FILLS, type IconId, type PaletteColor } from '@pulse-diagram/core';
import { Shape } from './shapes.js';
import { parseIconElements } from './icon-parser.js';
import type { NodeData } from '../../types/flow.js';
import styles from './CustomNode.module.css';

const DEFAULT_COLOR: PaletteColor = 'gray';
const DEFAULT_WIDTH = 150;
const DEFAULT_HEIGHT = 60;

function CustomNodeComponent(props: NodeProps): ReactElement {
  const data = props.data as NodeData;
  const rawWidth = (props as { width?: number }).width;
  const rawHeight = (props as { height?: number }).height;
  const width = typeof rawWidth === 'number' ? rawWidth : DEFAULT_WIDTH;
  const height = typeof rawHeight === 'number' ? rawHeight : DEFAULT_HEIGHT;
  const color: PaletteColor = data.color ?? DEFAULT_COLOR;
  const fill = NODE_FILLS[color];

  return (
    <div
      className={styles.wrapper}
      data-node-id={props.id}
      data-shape={data.shape}
      data-color={color}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.shape}>
        <Shape shape={data.shape} width={width} height={height} fill={fill} />
      </div>
      <div className={styles.content}>
        {data.icon !== undefined && <NodeIcon icon={data.icon} />}
        <div className={styles.label}>{data.label}</div>
        {data.sublabel !== undefined && <div className={styles.sublabel}>{data.sublabel}</div>}
        {data.annotations !== undefined && data.annotations.length > 0 && (
          <ul className={styles.annotations}>
            {data.annotations.map((annotation, index) => (
              <li key={index}>{annotation}</li>
            ))}
          </ul>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

function NodeIcon({ icon }: { readonly icon: IconId }): ReactElement {
  const children = useMemo(() => parseIconElements(ICON_PATHS[icon]), [icon]);
  return (
    <svg className={styles.icon} viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

export const CustomNode = memo(CustomNodeComponent);
