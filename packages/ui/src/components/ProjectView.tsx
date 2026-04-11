import { useEffect, useMemo, type ReactElement } from 'react';
import { useStore } from '../state/store.js';
import { getProject } from '../hooks/useApi.js';
import { DiagramCard } from './DiagramCard.js';
import styles from './Dashboard.module.css';

export interface ProjectViewProps {
  readonly projectId: string;
}

export function ProjectView({ projectId }: ProjectViewProps): ReactElement {
  const project = useStore((state) => state.projects[projectId]);
  const diagramSummaries = useStore((state) => state.diagramSummaries);
  const setProjectDiagrams = useStore((state) => state.setProjectDiagrams);
  const navigate = useStore((state) => state.navigate);

  useEffect(() => {
    let cancelled = false;
    getProject(projectId)
      .then((response) => {
        if (!cancelled) setProjectDiagrams(projectId, response.diagrams);
      })
      .catch(() => {
        // Non-fatal; WebSocket keeps state in sync.
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, setProjectDiagrams]);

  const diagrams = useMemo(
    () =>
      Object.values(diagramSummaries)
        .filter((d) => d.projectId === projectId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [diagramSummaries, projectId],
  );

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>{project?.name ?? projectId}</h2>
          <p className={styles.subtitle}>
            {diagrams.length} diagram{diagrams.length === 1 ? '' : 's'}
          </p>
        </div>
      </header>
      {diagrams.length === 0 ? (
        <div className={styles.empty}>
          <p>No diagrams in this project yet.</p>
          <p className={styles.empty__hint}>
            Ask Claude Code to create a diagram in &ldquo;{project?.name ?? projectId}&rdquo;.
          </p>
        </div>
      ) : (
        <div className={styles.grid}>
          {diagrams.map((diagram) => (
            <DiagramCard
              key={diagram.id}
              diagram={diagram}
              onOpen={(diagramId) => navigate({ name: 'diagram', projectId, diagramId })}
            />
          ))}
        </div>
      )}
    </section>
  );
}
