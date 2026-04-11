import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReactFlowProvider } from '@xyflow/react';
import { CustomNode } from '../src/components/nodes/CustomNode.js';
import type { NodeData } from '../src/types/flow.js';

function renderNode(data: NodeData, id = 'test-node'): void {
  const props = {
    id,
    type: 'custom',
    data,
    selected: false,
    isConnectable: false,
    xPos: 0,
    yPos: 0,
    zIndex: 0,
    dragging: false,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
    width: 180,
    height: 80,
    dragHandle: undefined,
    sourcePosition: undefined,
    targetPosition: undefined,
    deletable: true,
    draggable: true,
    selectable: true,
  };
  render(
    <ReactFlowProvider>
      <CustomNode {...(props as unknown as Parameters<typeof CustomNode>[0])} />
    </ReactFlowProvider>,
  );
}

describe('CustomNode — label rendering', () => {
  it('renders the label text', () => {
    renderNode({ kind: 'node', label: 'API Gateway', shape: 'box' });
    expect(screen.getByText('API Gateway')).toBeInTheDocument();
  });

  it('renders the sublabel when present', () => {
    renderNode({
      kind: 'node',
      label: 'Database',
      shape: 'cylinder',
      sublabel: 'PostgreSQL 16',
    });
    expect(screen.getByText('PostgreSQL 16')).toBeInTheDocument();
  });

  it('renders annotations as list items', () => {
    renderNode({
      kind: 'node',
      label: 'Workers',
      shape: 'box',
      annotations: ['Alpha', 'Beta', 'Gamma'],
    });
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
    expect(screen.getByText('Gamma')).toBeInTheDocument();
  });
});

describe('CustomNode — shape attribute', () => {
  it.each(['box', 'cylinder', 'diamond', 'hexagon', 'pill', 'circle'] as const)(
    '%s shape sets data-shape attribute',
    (shape) => {
      renderNode({ kind: 'node', label: 'X', shape });
      const wrapper = screen.getByText('X').closest('[data-node-id]');
      expect(wrapper).toHaveAttribute('data-shape', shape);
    },
  );
});

describe('CustomNode — color attribute', () => {
  it('applies the color attribute from data', () => {
    renderNode({ kind: 'node', label: 'Red node', shape: 'box', color: 'red' });
    const wrapper = screen.getByText('Red node').closest('[data-node-id]');
    expect(wrapper).toHaveAttribute('data-color', 'red');
  });

  it('defaults to gray when no color is set', () => {
    renderNode({ kind: 'node', label: 'Default', shape: 'box' });
    const wrapper = screen.getByText('Default').closest('[data-node-id]');
    expect(wrapper).toHaveAttribute('data-color', 'gray');
  });
});

describe('CustomNode — icon rendering', () => {
  it('renders an icon SVG when icon is set', () => {
    renderNode({ kind: 'node', label: 'Server', shape: 'box', icon: 'server' });
    const wrapper = screen.getByText('Server').closest('[data-node-id]');
    // Icon is an SVG element with viewBox 0 0 24 24
    const svgs = wrapper?.querySelectorAll('svg');
    // At least 2 SVGs: background shape + icon
    expect(svgs?.length).toBeGreaterThanOrEqual(2);
  });

  it('omits the icon when not set', () => {
    renderNode({ kind: 'node', label: 'No icon', shape: 'box' });
    const wrapper = screen.getByText('No icon').closest('[data-node-id]');
    // Only 1 SVG (background shape)
    const svgs = wrapper?.querySelectorAll('svg');
    expect(svgs?.length).toBe(1);
  });
});
