import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DiagramSchema } from '@pulse-diagram/core';
import { createProjectStore } from '../src/store/project-store.js';
import { createDiagramStore } from '../src/store/diagram-store.js';
import { slugify, ensureUniqueSlug } from '../src/store/slug.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let dataDir: string;

beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'pulse-diagram-test-'));
});

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

const sampleSchema: DiagramSchema = {
  id: 'sample',
  title: 'Sample',
  direction: 'TB',
  nodes: [
    { id: 'a', label: 'A', shape: 'box' },
    { id: 'b', label: 'B', shape: 'box' },
  ],
  edges: [
    { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid', arrowHead: 'arrow' },
  ],
  groups: [],
};

// ---------------------------------------------------------------------------
// slugify
// ---------------------------------------------------------------------------

describe('slugify', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(slugify('RCA Accelerator')).toBe('rca-accelerator');
  });

  it('strips punctuation and special characters', () => {
    expect(slugify("John's Project! (v2)")).toBe('john-s-project-v2');
  });

  it('collapses repeated hyphens', () => {
    expect(slugify('foo   bar')).toBe('foo-bar');
  });

  it('trims leading and trailing hyphens', () => {
    expect(slugify('  hello  ')).toBe('hello');
  });

  it('returns a fallback for empty input', () => {
    expect(slugify('')).toBe('untitled');
  });
});

describe('ensureUniqueSlug', () => {
  it('returns the slug unchanged when not taken', () => {
    expect(ensureUniqueSlug('foo', new Set())).toBe('foo');
  });

  it('appends -2 on first collision', () => {
    expect(ensureUniqueSlug('foo', new Set(['foo']))).toBe('foo-2');
  });

  it('increments the suffix until unique', () => {
    expect(ensureUniqueSlug('foo', new Set(['foo', 'foo-2', 'foo-3']))).toBe('foo-4');
  });
});

// ---------------------------------------------------------------------------
// ProjectStore
// ---------------------------------------------------------------------------

describe('ProjectStore', () => {
  it('creates a project and writes project.json to disk', async () => {
    const store = await createProjectStore({ dataDir });
    const project = await store.create({ name: 'RCA Accelerator', description: 'Test' });

    expect(project.id).toBe('rca-accelerator');
    expect(project.name).toBe('RCA Accelerator');
    expect(existsSync(join(dataDir, 'projects', 'rca-accelerator', 'project.json'))).toBe(true);
  });

  it('returns the project path from create()', async () => {
    const store = await createProjectStore({ dataDir });
    const project = await store.create({ name: 'Alpha' });
    expect(project.path).toBe(join(dataDir, 'projects', 'alpha'));
  });

  it('assigns unique IDs on slug collision', async () => {
    const store = await createProjectStore({ dataDir });
    const first = await store.create({ name: 'Duplicate' });
    const second = await store.create({ name: 'Duplicate' });
    expect(first.id).toBe('duplicate');
    expect(second.id).toBe('duplicate-2');
  });

  it('lists all projects sorted by updatedAt descending', async () => {
    const store = await createProjectStore({ dataDir });
    await store.create({ name: 'First' });
    await new Promise((r) => setTimeout(r, 5));
    await store.create({ name: 'Second' });
    const projects = await store.list();
    expect(projects).toHaveLength(2);
    expect(projects[0]!.name).toBe('Second');
    expect(projects[1]!.name).toBe('First');
  });

  it('returns a project by id via get()', async () => {
    const store = await createProjectStore({ dataDir });
    const created = await store.create({ name: 'Needle' });
    const found = await store.get(created.id);
    expect(found?.id).toBe('needle');
  });

  it('returns undefined when get() does not find a project', async () => {
    const store = await createProjectStore({ dataDir });
    expect(await store.get('ghost')).toBeUndefined();
  });

  it('deletes a project and removes its directory', async () => {
    const store = await createProjectStore({ dataDir });
    const created = await store.create({ name: 'ToDelete' });
    const dir = join(dataDir, 'projects', created.id);
    expect(existsSync(dir)).toBe(true);
    await store.delete(created.id);
    expect(existsSync(dir)).toBe(false);
    expect(await store.get(created.id)).toBeUndefined();
  });

  it('hydrates existing projects on startup', async () => {
    const store1 = await createProjectStore({ dataDir });
    await store1.create({ name: 'Persisted' });

    const store2 = await createProjectStore({ dataDir });
    const projects = await store2.list();
    expect(projects).toHaveLength(1);
    expect(projects[0]!.name).toBe('Persisted');
  });
});

// ---------------------------------------------------------------------------
// DiagramStore
// ---------------------------------------------------------------------------

describe('DiagramStore', () => {
  it('creates a diagram file under the project directory', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });

    const diagram = await store.create({
      projectId: project.id,
      title: 'System Architecture',
      schema: sampleSchema,
    });

    expect(diagram.id).toBe('system-architecture');
    expect(diagram.projectId).toBe(project.id);
    expect(existsSync(join(dataDir, 'projects', project.id, 'diagrams', 'system-architecture.json'))).toBe(true);
  });

  it('persists the schema as JSON on disk', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });
    const diagram = await store.create({ projectId: project.id, title: 'T', schema: sampleSchema });

    const raw = readFileSync(
      join(dataDir, 'projects', project.id, 'diagrams', `${diagram.id}.json`),
      'utf-8',
    );
    const parsed = JSON.parse(raw);
    expect(parsed.schema.nodes).toHaveLength(2);
  });

  it('assigns unique IDs within the same project', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });

    const first = await store.create({ projectId: project.id, title: 'Dup', schema: sampleSchema });
    const second = await store.create({ projectId: project.id, title: 'Dup', schema: sampleSchema });
    expect(first.id).toBe('dup');
    expect(second.id).toBe('dup-2');
  });

  it('updates a diagram and persists changes', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });
    const diagram = await store.create({ projectId: project.id, title: 'T', schema: sampleSchema });

    const updatedSchema: DiagramSchema = { ...sampleSchema, title: 'Updated' };
    const updated = await store.update(diagram.id, { schema: updatedSchema });
    expect(updated.schema.title).toBe('Updated');

    const raw = JSON.parse(
      readFileSync(join(dataDir, 'projects', project.id, 'diagrams', `${diagram.id}.json`), 'utf-8'),
    );
    expect(raw.schema.title).toBe('Updated');
  });

  it('lists diagrams for a project', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });
    await store.create({ projectId: project.id, title: 'Alpha', schema: sampleSchema });
    await store.create({ projectId: project.id, title: 'Beta', schema: sampleSchema });

    const diagrams = await store.listByProject(project.id);
    expect(diagrams).toHaveLength(2);
  });

  it('deletes a diagram and removes its file', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store = await createDiagramStore({ dataDir });
    const diagram = await store.create({ projectId: project.id, title: 'T', schema: sampleSchema });
    const file = join(dataDir, 'projects', project.id, 'diagrams', `${diagram.id}.json`);

    expect(existsSync(file)).toBe(true);
    await store.delete(diagram.id);
    expect(existsSync(file)).toBe(false);
    expect(await store.get(diagram.id)).toBeUndefined();
  });

  it('hydrates existing diagrams on startup', async () => {
    const projectStore = await createProjectStore({ dataDir });
    const project = await projectStore.create({ name: 'Proj' });
    const store1 = await createDiagramStore({ dataDir });
    await store1.create({ projectId: project.id, title: 'Persisted', schema: sampleSchema });

    const store2 = await createDiagramStore({ dataDir });
    const diagrams = await store2.listByProject(project.id);
    expect(diagrams).toHaveLength(1);
    expect(diagrams[0]!.title).toBe('Persisted');
  });
});
