import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Dashboard } from '../src/components/Dashboard.js';
import { useStore } from '../src/state/store.js';

// Mock the fetch-based API so tests don't hit the network.
const mockFetch = vi.fn();

beforeEach(() => {
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  mockFetch.mockReset();
  useStore.setState({
    projects: {},
    diagramSummaries: {},
    currentDiagram: undefined,
    view: { name: 'dashboard' },
    wsStatus: 'connecting',
    minimapVisible: true,
  });
});

afterEach(() => {
  delete (globalThis as { fetch?: unknown }).fetch;
});

describe('Dashboard', () => {
  it('shows the empty state when no projects exist', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ projects: [] }),
    });
    render(<Dashboard />);
    expect(await screen.findByText(/No projects yet/i)).toBeInTheDocument();
    expect(screen.getByText(/Ask Claude Code/i)).toBeInTheDocument();
  });

  it('fetches and renders projects', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        projects: [
          {
            id: 'p1',
            name: 'Project Alpha',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            diagramCount: 2,
          },
        ],
      }),
    });

    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('Project Alpha')).toBeInTheDocument();
    });
    expect(screen.getByText('2 diagrams')).toBeInTheDocument();
  });

  it('renders preloaded projects from the store without fetch', () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ projects: [] }),
    });

    useStore.setState({
      projects: {
        p1: {
          id: 'p1',
          name: 'Project Beta',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          diagramCount: 5,
        },
      },
    });

    render(<Dashboard />);
    expect(screen.getByText('Project Beta')).toBeInTheDocument();
    expect(screen.getByText('5 diagrams')).toBeInTheDocument();
  });
});
