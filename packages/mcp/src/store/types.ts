/**
 * Store types for project and diagram persistence.
 *
 * These types match the spec §4.1 data model. All identifiers are slugs
 * derived from user-supplied names/titles and guaranteed unique within
 * their parent scope (projects at the filesystem root, diagrams within
 * their project).
 */

import type { DiagramSchema } from '@pulse-diagram/core';

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Project returned from create() — includes the resolved filesystem path. */
export interface CreatedProject extends Project {
  readonly path: string;
}

export interface DiagramFile {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly description?: string;
  readonly schema: DiagramSchema;
  readonly thumbnail?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface StoreOptions {
  /** Root data directory. Defaults to `~/.pulse-diagram` at construction site. */
  readonly dataDir: string;
}
