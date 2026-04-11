/**
 * Group node component.
 *
 * Renders the background rectangle + border for a group container. React
 * Flow already handles child positioning via `parentId`/`extent: 'parent'`
 * so the group is literally just a styled box plus a label.
 *
 * See spec section 6.7 (Group Rendering).
 */

import { memo, type ReactElement } from 'react';
import type { NodeProps } from '@xyflow/react';
import { GROUP_BG, GROUP_BORDER, type PaletteColor } from '@pulse-diagram/core';
import type { GroupData } from '../../types/flow.js';
import styles from './GroupNode.module.css';

const DEFAULT_COLOR: PaletteColor = 'gray';

function GroupNodeComponent(props: NodeProps): ReactElement {
  const data = props.data as GroupData;
  const color: PaletteColor = data.color ?? DEFAULT_COLOR;

  const styleVars: React.CSSProperties & Record<string, string> = {
    '--group-fill': GROUP_BG[color],
    '--group-border': GROUP_BORDER[color],
  };

  return (
    <div
      className={`${styles.wrapper} ${styles[data.style]}`}
      data-group-id={props.id}
      data-color={color}
      data-style={data.style}
      style={styleVars}
    >
      <div className={styles.label}>{data.label}</div>
    </div>
  );
}

export const GroupNode = memo(GroupNodeComponent);
