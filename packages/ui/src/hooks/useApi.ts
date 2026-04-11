/**
 * Thin API client for the REST endpoints exposed by @pulse-diagram/mcp.
 *
 * These are plain `fetch` wrappers used only for initial page-load
 * hydration. Live updates flow through the WebSocket, not these routes.
 */

import type { DiagramSchema } from '@pulse-diagram/core';
import type { DiagramFull, DiagramSummary, ProjectSummary } from '../state/store.js';

export interface ProjectListResponse {
  readonly projects: ProjectSummary[];
}

export interface ProjectDetailResponse {
  readonly project: ProjectSummary;
  readonly diagrams: DiagramSummary[];
}

export interface DiagramDetailResponse {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly description?: string;
  readonly schema: DiagramSchema;
  readonly thumbnail?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${path}`);
  }
  return (await response.json()) as T;
}

export function getProjects(): Promise<ProjectListResponse> {
  return fetchJson<ProjectListResponse>('/api/projects');
}

export function getProject(id: string): Promise<ProjectDetailResponse> {
  return fetchJson<ProjectDetailResponse>(`/api/projects/${encodeURIComponent(id)}`);
}

export async function getDiagram(id: string): Promise<DiagramFull> {
  const raw = await fetchJson<DiagramDetailResponse>(`/api/diagrams/${encodeURIComponent(id)}`);
  return {
    id: raw.id,
    projectId: raw.projectId,
    title: raw.title,
    ...(raw.description !== undefined && { description: raw.description }),
    nodeCount: raw.schema.nodes.length,
    ...(raw.thumbnail !== undefined && { thumbnail: raw.thumbnail }),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    schema: raw.schema,
  };
}
