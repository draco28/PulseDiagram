/**
 * Filesystem-backed diagram store.
 *
 * Diagrams live at `{dataDir}/projects/{projectId}/diagrams/{slug}.json`.
 * The store maintains an in-memory index keyed by diagram ID with a
 * secondary index from projectId to owned diagram IDs so queries by
 * project are O(1) in the number of diagrams per project.
 */

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiagramSchema } from '@pulse-diagram/core';
import { ensureUniqueSlug, slugify } from './slug.js';
import type { DiagramFile, StoreOptions } from './types.js';

export interface CreateDiagramInput {
  readonly projectId: string;
  readonly title: string;
  readonly description?: string;
  readonly schema: DiagramSchema;
  readonly thumbnail?: string;
}

export interface UpdateDiagramInput {
  readonly title?: string;
  readonly description?: string;
  readonly schema?: DiagramSchema;
  readonly thumbnail?: string;
}

export interface DiagramStore {
  create(input: CreateDiagramInput): Promise<DiagramFile>;
  get(id: string): Promise<DiagramFile | undefined>;
  update(id: string, changes: UpdateDiagramInput): Promise<DiagramFile>;
  delete(id: string): Promise<void>;
  listByProject(projectId: string): Promise<DiagramFile[]>;
  countByProject(projectId: string): number;
  deleteByProject(projectId: string): Promise<number>;
}

export async function createDiagramStore(options: StoreOptions): Promise<DiagramStore> {
  const rootDir = join(options.dataDir, 'projects');
  await mkdir(rootDir, { recursive: true });

  const diagrams = new Map<string, DiagramFile>();
  const diagramsByProject = new Map<string, Set<string>>();
  await hydrate(rootDir, diagrams, diagramsByProject);

  const create = async (input: CreateDiagramInput): Promise<DiagramFile> => {
    const existingIds = diagramsByProject.get(input.projectId) ?? new Set<string>();
    const base = slugify(input.title);
    const id = ensureUniqueSlug(base, existingIds);
    const now = new Date().toISOString();

    const diagram: DiagramFile = {
      id,
      projectId: input.projectId,
      title: input.title,
      ...(input.description !== undefined && { description: input.description }),
      schema: input.schema,
      ...(input.thumbnail !== undefined && { thumbnail: input.thumbnail }),
      createdAt: now,
      updatedAt: now,
    };

    const dir = join(rootDir, input.projectId, 'diagrams');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${id}.json`), JSON.stringify(diagram, null, 2), 'utf-8');

    diagrams.set(id, diagram);
    existingIds.add(id);
    diagramsByProject.set(input.projectId, existingIds);
    return diagram;
  };

  const get = async (id: string): Promise<DiagramFile | undefined> => diagrams.get(id);

  const update = async (id: string, changes: UpdateDiagramInput): Promise<DiagramFile> => {
    const existing = diagrams.get(id);
    if (existing === undefined) {
      throw new Error(`diagram "${id}" not found`);
    }
    const next: DiagramFile = {
      ...existing,
      ...(changes.title !== undefined && { title: changes.title }),
      ...(changes.description !== undefined && { description: changes.description }),
      ...(changes.schema !== undefined && { schema: changes.schema }),
      ...(changes.thumbnail !== undefined && { thumbnail: changes.thumbnail }),
      updatedAt: new Date().toISOString(),
    };

    const file = join(rootDir, existing.projectId, 'diagrams', `${id}.json`);
    await writeFile(file, JSON.stringify(next, null, 2), 'utf-8');
    diagrams.set(id, next);
    return next;
  };

  const deleteDiagram = async (id: string): Promise<void> => {
    const existing = diagrams.get(id);
    if (existing === undefined) return;
    const file = join(rootDir, existing.projectId, 'diagrams', `${id}.json`);
    if (existsSync(file)) {
      await rm(file, { force: true });
    }
    diagrams.delete(id);
    diagramsByProject.get(existing.projectId)?.delete(id);
  };

  const listByProject = async (projectId: string): Promise<DiagramFile[]> => {
    const ids = diagramsByProject.get(projectId);
    if (ids === undefined) return [];
    return Array.from(ids)
      .map((id) => diagrams.get(id))
      .filter((d): d is DiagramFile => d !== undefined)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  };

  const countByProject = (projectId: string): number =>
    diagramsByProject.get(projectId)?.size ?? 0;

  const deleteByProject = async (projectId: string): Promise<number> => {
    const ids = Array.from(diagramsByProject.get(projectId) ?? []);
    for (const id of ids) {
      diagrams.delete(id);
    }
    diagramsByProject.delete(projectId);
    return ids.length;
  };

  return {
    create,
    get,
    update,
    delete: deleteDiagram,
    listByProject,
    countByProject,
    deleteByProject,
  };
}

// ---------------------------------------------------------------------------
// Hydration
// ---------------------------------------------------------------------------

async function hydrate(
  rootDir: string,
  diagrams: Map<string, DiagramFile>,
  byProject: Map<string, Set<string>>,
): Promise<void> {
  let projectDirs: string[];
  try {
    projectDirs = await readdir(rootDir);
  } catch {
    return;
  }

  for (const projectId of projectDirs) {
    const dir = join(rootDir, projectId, 'diagrams');
    if (!existsSync(dir)) continue;
    let files: string[];
    try {
      files = await readdir(dir);
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const raw = await readFile(join(dir, file), 'utf-8');
        const diagram = JSON.parse(raw) as DiagramFile;
        if (typeof diagram.id === 'string' && diagram.projectId === projectId) {
          diagrams.set(diagram.id, diagram);
          const owned = byProject.get(projectId) ?? new Set<string>();
          owned.add(diagram.id);
          byProject.set(projectId, owned);
        }
      } catch {
        // Skip corrupt files.
      }
    }
  }
}
