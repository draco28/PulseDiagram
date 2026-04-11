import { memo, useMemo, type ReactElement } from 'react';
import type { DiagramSummary } from '../state/store.js';
import { parseIconElements } from './nodes/icon-parser.js';
import styles from './Dashboard.module.css';

export interface DiagramCardProps {
  readonly diagram: DiagramSummary;
  readonly onOpen: (diagramId: string) => void;
}

function DiagramCardComponent({ diagram, onOpen }: DiagramCardProps): ReactElement {
  const thumbnail = useMemo(() => {
    if (diagram.thumbnail === undefined) return undefined;
    return parseSvgThumbnail(diagram.thumbnail);
  }, [diagram.thumbnail]);

  return (
    <button
      type="button"
      className={styles.diagramCard}
      data-diagram-id={diagram.id}
      onClick={() => onOpen(diagram.id)}
    >
      <div className={styles.diagramCard__thumb}>
        {thumbnail ?? <ThumbnailPlaceholder />}
      </div>
      <div className={styles.diagramCard__body}>
        <h4 className={styles.diagramCard__title}>{diagram.title}</h4>
        <div className={styles.diagramCard__meta}>
          <span>
            {diagram.nodeCount} node{diagram.nodeCount === 1 ? '' : 's'}
          </span>
          <span>{formatRelative(diagram.updatedAt)}</span>
        </div>
      </div>
    </button>
  );
}

function ThumbnailPlaceholder(): ReactElement {
  return (
    <svg viewBox="0 0 300 200" aria-hidden="true">
      <rect x={0} y={0} width={300} height={200} fill="#0D1117" />
      <text x={150} y={100} textAnchor="middle" fontSize={12} fill="#484F58">
        no preview
      </text>
    </svg>
  );
}

/**
 * Parse the thumbnail SVG string produced by `@pulse-diagram/core`'s
 * `generateThumbnail` into a React element tree, avoiding any raw HTML
 * injection path.
 *
 * The SVG is machine-generated from a fixed vocabulary (rect, circle,
 * ellipse, polygon, path) — same set as our icon fragments — so we
 * reuse `parseIconElements` on the inner content.
 */
function parseSvgThumbnail(svg: string): ReactElement | undefined {
  const viewBoxMatch = svg.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch?.[1] ?? '0 0 300 200';
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const children = parseIconElements(inner);
  if (children.length === 0) return undefined;
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="100%" height="100%" fill="#0D1117" />
      {children}
    </svg>
  );
}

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

export const DiagramCard = memo(DiagramCardComponent);
