/**
 * Zustand store — single source of truth for the UI.
 *
 * The store holds server-driven state (projects, diagrams) and UI state
 * (navigation, WebSocket status). All mutations happen through named
 * actions so components never poke the raw state directly.
 *
 * Design goals:
 *   - Single store (no context gymnastics)
 *   - Selectors are cheap (shallow equality by default)
 *   - Dispatch from anywhere via `useStore.getState()` — useful for the
 *     WebSocket hook which lives outside React's component tree.
 */

import { create } from 'zustand';
import type { DiagramSchema } from '@pulse-diagram/core';
import type { WireProject, WSMessage } from '../types/ws.js';

// ---------------------------------------------------------------------------
// View / navigation
// ---------------------------------------------------------------------------

export type View =
  | { name: 'dashboard' }
  | { name: 'project'; projectId: string }
  | { name: 'diagram'; projectId: string; diagramId: string };

// ---------------------------------------------------------------------------
// Diagram payload (what we render on the canvas)
// ---------------------------------------------------------------------------

export interface DiagramSummary {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly description?: string;
  readonly nodeCount: number;
  readonly thumbnail?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DiagramFull extends DiagramSummary {
  readonly schema: DiagramSchema;
}

export interface ProjectSummary extends WireProject {
  readonly diagramCount: number;
}

// ---------------------------------------------------------------------------
// WebSocket connection state
// ---------------------------------------------------------------------------

export type WsStatus = 'connecting' | 'open' | 'closed' | 'reconnecting';

// ---------------------------------------------------------------------------
// Store shape
// ---------------------------------------------------------------------------

export interface DiagramState {
  // Server-driven state
  readonly projects: Record<string, ProjectSummary>;
  readonly diagramSummaries: Record<string, DiagramSummary>;
  readonly currentDiagram: DiagramFull | undefined;

  // UI state
  readonly view: View;
  readonly wsStatus: WsStatus;
  readonly minimapVisible: boolean;

  // Actions — snapshot replacement (from REST fetches)
  setProjects(projects: readonly ProjectSummary[]): void;
  setProjectDiagrams(projectId: string, diagrams: readonly DiagramSummary[]): void;
  setCurrentDiagram(diagram: DiagramFull | undefined): void;

  // Actions — navigation
  navigate(view: View): void;

  // Actions — websocket
  setWsStatus(status: WsStatus): void;
  applyWsMessage(message: WSMessage): void;

  // Actions — UI preferences
  toggleMinimap(): void;
}

// ---------------------------------------------------------------------------
// Store implementation
// ---------------------------------------------------------------------------

export const useStore = create<DiagramState>((set, get) => ({
  projects: {},
  diagramSummaries: {},
  currentDiagram: undefined,
  view: { name: 'dashboard' },
  wsStatus: 'connecting',
  minimapVisible: true,

  setProjects: (projects) => {
    const byId: Record<string, ProjectSummary> = {};
    for (const project of projects) byId[project.id] = project;
    set({ projects: byId });
  },

  setProjectDiagrams: (projectId, diagrams) => {
    // Keep diagrams from other projects intact while replacing this project's set.
    const next = { ...get().diagramSummaries };
    for (const id of Object.keys(next)) {
      if (next[id]?.projectId === projectId) delete next[id];
    }
    for (const diagram of diagrams) next[diagram.id] = diagram;
    set({ diagramSummaries: next });
  },

  setCurrentDiagram: (diagram) => set({ currentDiagram: diagram }),

  navigate: (view) => set({ view }),

  setWsStatus: (status) => set({ wsStatus: status }),

  applyWsMessage: (message) => {
    switch (message.type) {
      case 'project_created': {
        const projects = {
          ...get().projects,
          [message.project.id]: { ...message.project, diagramCount: 0 },
        };
        set({ projects });
        return;
      }
      case 'project_deleted': {
        const projects = { ...get().projects };
        delete projects[message.projectId];
        // Also drop any cached diagrams from that project.
        const diagrams = { ...get().diagramSummaries };
        for (const id of Object.keys(diagrams)) {
          if (diagrams[id]?.projectId === message.projectId) delete diagrams[id];
        }
        set({ projects, diagramSummaries: diagrams });
        return;
      }
      case 'diagram_created': {
        const summary: DiagramSummary = {
          id: message.diagramId,
          projectId: message.projectId,
          title: message.schema.title,
          nodeCount: message.schema.nodes.length,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        set({
          diagramSummaries: { ...get().diagramSummaries, [message.diagramId]: summary },
        });
        // If we're looking at the project that received the diagram, bump count.
        const project = get().projects[message.projectId];
        if (project) {
          set({
            projects: {
              ...get().projects,
              [message.projectId]: {
                ...project,
                diagramCount: project.diagramCount + 1,
                updatedAt: new Date().toISOString(),
              },
            },
          });
        }
        return;
      }
      case 'diagram_updated': {
        const existing = get().diagramSummaries[message.diagramId];
        if (existing !== undefined) {
          set({
            diagramSummaries: {
              ...get().diagramSummaries,
              [message.diagramId]: {
                ...existing,
                nodeCount: message.schema.nodes.length,
                updatedAt: new Date().toISOString(),
              },
            },
          });
        }
        const current = get().currentDiagram;
        if (current !== undefined && current.id === message.diagramId) {
          set({
            currentDiagram: {
              ...current,
              schema: message.schema,
              nodeCount: message.schema.nodes.length,
              updatedAt: new Date().toISOString(),
            },
          });
        }
        return;
      }
      case 'diagram_deleted': {
        const diagrams = { ...get().diagramSummaries };
        const removed = diagrams[message.diagramId];
        delete diagrams[message.diagramId];
        set({ diagramSummaries: diagrams });
        if (removed !== undefined) {
          const project = get().projects[removed.projectId];
          if (project !== undefined) {
            set({
              projects: {
                ...get().projects,
                [removed.projectId]: {
                  ...project,
                  diagramCount: Math.max(0, project.diagramCount - 1),
                },
              },
            });
          }
        }
        // If it was the current diagram, navigate back up.
        const current = get().currentDiagram;
        if (current !== undefined && current.id === message.diagramId) {
          set({ currentDiagram: undefined, view: { name: 'project', projectId: current.projectId } });
        }
        return;
      }
      case 'navigate': {
        if (message.target === 'dashboard') {
          set({ view: { name: 'dashboard' } });
        } else if (message.target === 'project' && message.projectId !== undefined) {
          set({ view: { name: 'project', projectId: message.projectId } });
        } else if (
          message.target === 'diagram' &&
          message.projectId !== undefined &&
          message.diagramId !== undefined
        ) {
          set({
            view: { name: 'diagram', projectId: message.projectId, diagramId: message.diagramId },
          });
        }
        return;
      }
    }
  },

  toggleMinimap: () => set({ minimapVisible: !get().minimapVisible }),
}));
