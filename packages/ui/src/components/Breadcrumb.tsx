import type { ReactElement } from 'react';
import { useStore } from '../state/store.js';
import styles from './Dashboard.module.css';

export function Breadcrumb(): ReactElement {
  const view = useStore((state) => state.view);
  const projects = useStore((state) => state.projects);
  const currentDiagram = useStore((state) => state.currentDiagram);
  const navigate = useStore((state) => state.navigate);

  if (view.name === 'dashboard') {
    return (
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <span className={styles.breadcrumb__current}>Dashboard</span>
      </nav>
    );
  }

  const projectName =
    view.name === 'project'
      ? projects[view.projectId]?.name ?? view.projectId
      : projects[view.projectId]?.name ?? view.projectId;

  return (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <button
        type="button"
        className={styles.breadcrumb__link}
        onClick={() => navigate({ name: 'dashboard' })}
      >
        Dashboard
      </button>
      <span className={styles.breadcrumb__separator}>/</span>
      {view.name === 'project' ? (
        <span className={styles.breadcrumb__current}>{projectName}</span>
      ) : (
        <>
          <button
            type="button"
            className={styles.breadcrumb__link}
            onClick={() => navigate({ name: 'project', projectId: view.projectId })}
          >
            {projectName}
          </button>
          <span className={styles.breadcrumb__separator}>/</span>
          <span className={styles.breadcrumb__current}>{currentDiagram?.title ?? view.diagramId}</span>
        </>
      )}
    </nav>
  );
}
