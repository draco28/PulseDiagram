import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../src/components/Toolbar.js';
import { useStore } from '../src/state/store.js';

beforeEach(() => {
  useStore.setState({
    projects: {},
    diagramSummaries: {},
    currentDiagram: undefined,
    view: { name: 'diagram', projectId: 'p1', diagramId: 'd1' },
    wsStatus: 'open',
    minimapVisible: true,
  });
});

describe('Toolbar', () => {
  it('renders the diagram title and node count', () => {
    render(<Toolbar projectId="p1" diagramTitle="System Architecture" nodeCount={12} />);
    expect(screen.getByText('System Architecture')).toBeInTheDocument();
    expect(screen.getByText('12 nodes')).toBeInTheDocument();
  });

  it('uses singular form for one node', () => {
    render(<Toolbar projectId="p1" diagramTitle="X" nodeCount={1} />);
    expect(screen.getByText('1 node')).toBeInTheDocument();
  });

  it('back button navigates to project view', () => {
    render(<Toolbar projectId="p1" diagramTitle="X" nodeCount={1} />);
    fireEvent.click(screen.getByText(/Back/i));
    expect(useStore.getState().view).toEqual({ name: 'project', projectId: 'p1' });
  });

  it('minimap toggle flips minimapVisible', () => {
    render(<Toolbar projectId="p1" diagramTitle="X" nodeCount={1} />);
    expect(useStore.getState().minimapVisible).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /minimap/i }));
    expect(useStore.getState().minimapVisible).toBe(false);
  });

  it('aria-pressed reflects minimap state', () => {
    render(<Toolbar projectId="p1" diagramTitle="X" nodeCount={1} />);
    const toggle = screen.getByRole('button', { name: /minimap/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
