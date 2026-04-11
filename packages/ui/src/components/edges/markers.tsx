/**
 * SVG marker definitions for edge arrow heads and tails.
 *
 * Mounted once at the top of the React Flow canvas via an inline
 * `<svg>` with `<defs>`. Markers are referenced by id from custom edge
 * components (`url(#arrow-arrow)` etc.). We intentionally keep a single
 * color per marker (the default edge color); colored edges override by
 * rendering their own inline marker via CSS currentColor.
 */

import type { ReactElement } from 'react';

export const MARKER_IDS = {
  arrow: 'pulse-marker-arrow',
  diamond: 'pulse-marker-diamond',
  circle: 'pulse-marker-circle',
  none: 'pulse-marker-none',
} as const;

export function EdgeMarkerDefs(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        <marker
          id={MARKER_IDS.arrow}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
        <marker
          id={MARKER_IDS.diamond}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill="currentColor" />
        </marker>
        <marker
          id={MARKER_IDS.circle}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <circle cx="5" cy="5" r="4" fill="currentColor" />
        </marker>
        <marker
          id={MARKER_IDS.none}
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="0"
          markerHeight="0"
        />
      </defs>
    </svg>
  );
}
