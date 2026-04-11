import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Position, ReactFlowProvider } from '@xyflow/react';
import { CustomEdge } from '../src/components/edges/CustomEdge.js';
import type { EdgeData } from '../src/types/flow.js';

// Testing React Flow edges in isolation: we render CustomEdge inside an
// <svg> + ReactFlowProvider (required for EdgeLabelRenderer's context)
// and pass the same props the real canvas would provide at runtime.
// This exercises our logic (style mapping, label rendering, marker
// selection) without pulling in React Flow's viewport/measurement
// pipeline, which is hostile to jsdom.

function makeProps(data: EdgeData) {
  return {
    id: 'e1',
    source: 'a',
    target: 'b',
    sourceX: 0,
    sourceY: 0,
    targetX: 200,
    targetY: 200,
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    data,
    selected: false,
    animated: false,
    markerEnd: undefined,
    markerStart: undefined,
    interactionWidth: 20,
    sourceHandleId: null,
    targetHandleId: null,
  };
}

function renderEdge(data: EdgeData): HTMLElement {
  const { container } = render(
    <ReactFlowProvider>
      <svg width="400" height="400">
        <CustomEdge
          {...(makeProps(data) as unknown as Parameters<typeof CustomEdge>[0])}
        />
      </svg>
      {/* React Flow renders edge labels into a dedicated viewport div. */}
      <div className="react-flow__edgelabel-renderer" />
    </ReactFlowProvider>,
  );
  return container as HTMLElement;
}

describe('CustomEdge — line styles', () => {
  it('applies data-style="solid"', () => {
    const container = renderEdge({
      style: 'solid',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    expect(container.querySelector('[data-edge-id="e1"]')).toHaveAttribute('data-style', 'solid');
  });

  it('applies data-style="dashed"', () => {
    const container = renderEdge({
      style: 'dashed',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    expect(container.querySelector('[data-edge-id="e1"]')).toHaveAttribute('data-style', 'dashed');
  });

  it('applies data-style="dotted"', () => {
    const container = renderEdge({
      style: 'dotted',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    expect(container.querySelector('[data-edge-id="e1"]')).toHaveAttribute('data-style', 'dotted');
  });
});

describe('CustomEdge — path rendering', () => {
  it('renders a path element for the edge', () => {
    const container = renderEdge({
      style: 'solid',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    const path = container.querySelector('[data-edge-id="e1"] path');
    expect(path).not.toBeNull();
  });

  it('applies stroke-dasharray on dashed edges', () => {
    const container = renderEdge({
      style: 'dashed',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    const path = container.querySelector('[data-edge-id="e1"] path') as SVGPathElement | null;
    expect(path?.style.strokeDasharray).toBe('6 4');
  });
});

describe('CustomEdge — marker selection', () => {
  it('omits markerStart when arrowTail is undefined', () => {
    const container = renderEdge({
      style: 'solid',
      arrowHead: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    const path = container.querySelector('[data-edge-id="e1"] path');
    expect(path?.getAttribute('marker-start')).toBeNull();
  });

  it('sets markerStart when arrowTail is set', () => {
    const container = renderEdge({
      style: 'solid',
      arrowHead: 'arrow',
      arrowTail: 'arrow',
      from: { type: 'node', id: 'a' },
      to: { type: 'node', id: 'b' },
    });
    const path = container.querySelector('[data-edge-id="e1"] path');
    expect(path?.getAttribute('marker-start')).toContain('pulse-marker-arrow');
  });
});
