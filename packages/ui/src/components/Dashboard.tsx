import { useEffect, useMemo, type ReactElement } from 'react';
import { useStore } from '../state/store.js';
import { getProjects } from '../hooks/useApi.js';
import { ProjectCard } from './ProjectCard.js';
import styles from './Dashboard.module.css';

export function Dashboard(): ReactElement {
  const projects = useStore((state) => state.projects);
  const setProjects = useStore((state) => state.setProjects);
  const navigate = useStore((state) => state.navigate);

  useEffect(() => {
    let cancelled = false;
    getProjects()
      .then((response) => {
        if (!cancelled) setProjects(response.projects);
      })
      .catch(() => {
        // REST fetch failures are non-fatal; the WebSocket will still
        // populate state as mutations happen.
      });
    return () => {
      cancelled = true;
    };
  }, [setProjects]);

  const sortedProjects = useMemo(
    () =>
      Object.values(projects).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [projects],
  );

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>Projects</h2>
          <p className={styles.subtitle}>
            {sortedProjects.length} project{sortedProjects.length === 1 ? '' : 's'}
          </p>
        </div>
      </header>
      {sortedProjects.length === 0 ? (
        <EmptyDashboard />
      ) : (
        <div className={styles.grid}>
          {sortedProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={(projectId) => navigate({ name: 'project', projectId })}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function EmptyDashboard(): ReactElement {
  return (
    <div className={styles.empty}>
      <p>No projects yet.</p>
      <p className={styles.empty__hint}>
        Ask Claude Code: &ldquo;create a project and draw my architecture&rdquo;
      </p>
    </div>
  );
}
