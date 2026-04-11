import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../src/state/store.js';
import type { DiagramSchema } from '@pulse-diagram/core';

const sampleSchema: DiagramSchema = {
  id: 's',
  title: 'Sample',
  direction: 'TB',
  nodes: [{ id: 'a', label: 'A', shape: 'box' }],
  edges: [],
  groups: [],
};

beforeEach(() => {
  // Reset to initial state between tests.
  useStore.setState({
    projects: {},
    diagramSummaries: {},
    currentDiagram: undefined,
    view: { name: 'dashboard' },
    wsStatus: 'connecting',
    minimapVisible: true,
  });
});

describe('store — navigation', () => {
  it('starts on the dashboard view', () => {
    expect(useStore.getState().view).toEqual({ name: 'dashboard' });
  });

  it('navigates to a project view', () => {
    useStore.getState().navigate({ name: 'project', projectId: 'p1' });
    expect(useStore.getState().view).toEqual({ name: 'project', projectId: 'p1' });
  });

  it('navigates to a diagram view', () => {
    useStore.getState().navigate({ name: 'diagram', projectId: 'p1', diagramId: 'd1' });
    expect(useStore.getState().view).toEqual({
      name: 'diagram',
      projectId: 'p1',
      diagramId: 'd1',
    });
  });
});

describe('store — projects', () => {
  it('replaces the projects snapshot on setProjects', () => {
    useStore.getState().setProjects([
      {
        id: 'p1',
        name: 'P1',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        diagramCount: 0,
      },
    ]);
    expect(Object.keys(useStore.getState().projects)).toEqual(['p1']);
  });

  it('adds a project on project_created WebSocket event', () => {
    useStore.getState().applyWsMessage({
      type: 'project_created',
      project: {
        id: 'p1',
        name: 'P1',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    });
    expect(useStore.getState().projects.p1?.diagramCount).toBe(0);
  });

  it('removes a project and its diagrams on project_deleted', () => {
    useStore.getState().setProjects([
      {
        id: 'p1',
        name: 'P1',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        diagramCount: 1,
      },
    ]);
    useStore.getState().setProjectDiagrams('p1', [
      {
        id: 'd1',
        projectId: 'p1',
        title: 'D1',
        nodeCount: 1,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);

    useStore.getState().applyWsMessage({ type: 'project_deleted', projectId: 'p1' });

    expect(useStore.getState().projects.p1).toBeUndefined();
    expect(useStore.getState().diagramSummaries.d1).toBeUndefined();
  });
});

describe('store — diagrams', () => {
  beforeEach(() => {
    useStore.getState().setProjects([
      {
        id: 'p1',
        name: 'P1',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        diagramCount: 0,
      },
    ]);
  });

  it('adds a diagram summary and bumps the project count on diagram_created', () => {
    useStore.getState().applyWsMessage({
      type: 'diagram_created',
      projectId: 'p1',
      diagramId: 'd1',
      schema: sampleSchema,
    });
    expect(useStore.getState().diagramSummaries.d1?.title).toBe('Sample');
    expect(useStore.getState().projects.p1?.diagramCount).toBe(1);
  });

  it('updates the current diagram if the ID matches on diagram_updated', () => {
    useStore.getState().setCurrentDiagram({
      id: 'd1',
      projectId: 'p1',
      title: 'Sample',
      nodeCount: 1,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      schema: sampleSchema,
    });
    const nextSchema: DiagramSchema = {
      ...sampleSchema,
      nodes: [...sampleSchema.nodes, { id: 'b', label: 'B', shape: 'box' }],
    };
    useStore.getState().applyWsMessage({
      type: 'diagram_updated',
      diagramId: 'd1',
      schema: nextSchema,
    });
    expect(useStore.getState().currentDiagram?.schema.nodes).toHaveLength(2);
  });

  it('removes a diagram and decrements the project count on diagram_deleted', () => {
    useStore.getState().applyWsMessage({
      type: 'diagram_created',
      projectId: 'p1',
      diagramId: 'd1',
      schema: sampleSchema,
    });
    useStore.getState().applyWsMessage({ type: 'diagram_deleted', diagramId: 'd1' });
    expect(useStore.getState().diagramSummaries.d1).toBeUndefined();
    expect(useStore.getState().projects.p1?.diagramCount).toBe(0);
  });
});

describe('store — navigate message', () => {
  it('handles navigate to dashboard', () => {
    useStore.getState().navigate({ name: 'diagram', projectId: 'p1', diagramId: 'd1' });
    useStore.getState().applyWsMessage({ type: 'navigate', target: 'dashboard' });
    expect(useStore.getState().view).toEqual({ name: 'dashboard' });
  });

  it('handles navigate to a specific diagram', () => {
    useStore.getState().applyWsMessage({
      type: 'navigate',
      target: 'diagram',
      projectId: 'p1',
      diagramId: 'd1',
    });
    expect(useStore.getState().view).toEqual({
      name: 'diagram',
      projectId: 'p1',
      diagramId: 'd1',
    });
  });
});

describe('store — UI state', () => {
  it('toggles minimap visibility', () => {
    const initial = useStore.getState().minimapVisible;
    useStore.getState().toggleMinimap();
    expect(useStore.getState().minimapVisible).toBe(!initial);
  });

  it('updates ws status via setWsStatus', () => {
    useStore.getState().setWsStatus('open');
    expect(useStore.getState().wsStatus).toBe('open');
  });
});
