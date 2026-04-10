/**
 * Filesystem-backed project store.
 *
 * Projects live at `{dataDir}/projects/{slug}/project.json`.
 * A write-through cache keeps in-memory state in sync with the filesystem:
 *   - mutations update both memory and disk in one operation
 *   - startup hydration reads existing project.json files into memory
 *
 * The store is a factory (not a class) so it composes easily with other
 * factories in the MCP package without implicit mutable globals.
 */

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ensureUniqueSlug, slugify } from './slug.js';
import type { CreatedProject, Project, StoreOptions } from './types.js';

export interface CreateProjectInput {
  readonly name: string;
  readonly description?: string;
}

export interface ProjectStore {
  create(input: CreateProjectInput): Promise<CreatedProject>;
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  delete(id: string): Promise<void>;
  /** Absolute filesystem path for a project's directory. */
  pathFor(id: string): string;
}

export async function createProjectStore(options: StoreOptions): Promise<ProjectStore> {
  const rootDir = join(options.dataDir, 'projects');
  await mkdir(rootDir, { recursive: true });

  const cache = new Map<string, Project>();
  await hydrate(rootDir, cache);

  const create = async (input: CreateProjectInput): Promise<CreatedProject> => {
    const base = slugify(input.name);
    const id = ensureUniqueSlug(base, new Set(cache.keys()));
    const now = new Date().toISOString();
    const project: Project = {
      id,
      name: input.name,
      ...(input.description !== undefined && { description: input.description }),
      createdAt: now,
      updatedAt: now,
    };
    const dir = join(rootDir, id);
    await mkdir(join(dir, 'diagrams'), { recursive: true });
    await writeFile(join(dir, 'project.json'), JSON.stringify(project, null, 2), 'utf-8');
    cache.set(id, project);
    return { ...project, path: dir };
  };

  const list = async (): Promise<Project[]> => {
    return Array.from(cache.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  };

  const get = async (id: string): Promise<Project | undefined> => cache.get(id);

  const deleteProject = async (id: string): Promise<void> => {
    const dir = join(rootDir, id);
    if (existsSync(dir)) {
      await rm(dir, { recursive: true, force: true });
    }
    cache.delete(id);
  };

  const pathFor = (id: string): string => join(rootDir, id);

  return { create, list, get, delete: deleteProject, pathFor };
}

// ---------------------------------------------------------------------------
// Hydration
// ---------------------------------------------------------------------------

async function hydrate(rootDir: string, cache: Map<string, Project>): Promise<void> {
  let entries: string[];
  try {
    entries = await readdir(rootDir);
  } catch {
    return;
  }

  for (const entry of entries) {
    const file = join(rootDir, entry, 'project.json');
    if (!existsSync(file)) continue;
    try {
      const raw = await readFile(file, 'utf-8');
      const project = JSON.parse(raw) as Project;
      if (typeof project.id === 'string') {
        cache.set(project.id, project);
      }
    } catch {
      // Corrupt project file — skip silently; the operator can inspect.
    }
  }
}
