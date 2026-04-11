import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReactFlowProvider } from '@xyflow/react';
import { GroupNode } from '../src/components/nodes/GroupNode.js';
import type { GroupData } from '../src/types/flow.js';

function renderGroup(data: GroupData, id = 'test-group'): HTMLElement {
  const props = {
    id,
    type: 'group',
    data,
    selected: false,
    isConnectable: false,
    xPos: 0,
    yPos: 0,
    zIndex: 0,
    dragging: false,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
    width: 300,
    height: 200,
  };
  const { container } = render(
    <ReactFlowProvider>
      <GroupNode {...(props as unknown as Parameters<typeof GroupNode>[0])} />
    </ReactFlowProvider>,
  );
  return container as HTMLElement;
}

describe('GroupNode', () => {
  it('renders the label', () => {
    renderGroup({ kind: 'group', label: 'PLATFORM', style: 'solid' });
    expect(screen.getByText('PLATFORM')).toBeInTheDocument();
  });

  it('applies data-color from data', () => {
    const container = renderGroup({ kind: 'group', label: 'G', style: 'solid', color: 'blue' });
    const el = container.querySelector('[data-group-id="test-group"]');
    expect(el).toHaveAttribute('data-color', 'blue');
  });

  it('defaults to gray when no color is set', () => {
    const container = renderGroup({ kind: 'group', label: 'G', style: 'solid' });
    const el = container.querySelector('[data-group-id="test-group"]');
    expect(el).toHaveAttribute('data-color', 'gray');
  });

  it('applies data-style matching the line style', () => {
    const container = renderGroup({ kind: 'group', label: 'G', style: 'dashed' });
    const el = container.querySelector('[data-group-id="test-group"]');
    expect(el).toHaveAttribute('data-style', 'dashed');
  });

  it('sets CSS custom properties for fill and border from core palette', () => {
    const container = renderGroup({ kind: 'group', label: 'G', style: 'solid', color: 'red' });
    const el = container.querySelector('[data-group-id="test-group"]') as HTMLElement;
    expect(el.style.getPropertyValue('--group-fill')).toBe('#2D1F1F');
    expect(el.style.getPropertyValue('--group-border')).toBe('#FF6B6B80');
  });
});
