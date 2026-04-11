import { memo, type ReactElement } from 'react';
import type { ProjectSummary } from '../state/store.js';
import styles from './Dashboard.module.css';

export interface ProjectCardProps {
  readonly project: ProjectSummary;
  readonly onOpen: (projectId: string) => void;
}

function ProjectCardComponent({ project, onOpen }: ProjectCardProps): ReactElement {
  return (
    <button
      type="button"
      className={styles.card}
      data-project-id={project.id}
      onClick={() => onOpen(project.id)}
    >
      <h3 className={styles.card__name}>{project.name}</h3>
      {project.description !== undefined && (
        <p className={styles.card__description}>{project.description}</p>
      )}
      <div className={styles.card__meta}>
        <span>
          {project.diagramCount} diagram{project.diagramCount === 1 ? '' : 's'}
        </span>
        <span>{formatRelative(project.updatedAt)}</span>
      </div>
    </button>
  );
}

export const ProjectCard = memo(ProjectCardComponent);

function formatRelative(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return '';
  const diffMs = Date.now() - parsed;
  const diffMin = Math.round(diffMs / 60_000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  const diffD = Math.round(diffH / 24);
  return `${diffD}d ago`;
}
