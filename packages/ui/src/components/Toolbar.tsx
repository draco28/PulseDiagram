import type { ReactElement } from 'react';
import { useStore } from '../state/store.js';
import styles from './Toolbar.module.css';

export interface ToolbarProps {
  readonly projectId: string;
  readonly diagramTitle: string;
  readonly nodeCount: number;
}

export function Toolbar({ projectId, diagramTitle, nodeCount }: ToolbarProps): ReactElement {
  const navigate = useStore((state) => state.navigate);
  const minimapVisible = useStore((state) => state.minimapVisible);
  const toggleMinimap = useStore((state) => state.toggleMinimap);

  return (
    <header className={styles.toolbar} data-testid="diagram-toolbar">
      <button
        type="button"
        className={styles.back}
        onClick={() => navigate({ name: 'project', projectId })}
      >
        ← Back
      </button>
      <h1 className={styles.title}>
        {diagramTitle}
        <span className={styles.subtitle}>
          {nodeCount} node{nodeCount === 1 ? '' : 's'}
        </span>
      </h1>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.toggle}
          aria-pressed={minimapVisible}
          onClick={toggleMinimap}
        >
          Minimap
        </button>
      </div>
    </header>
  );
}
