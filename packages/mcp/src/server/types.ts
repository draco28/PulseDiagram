/**
 * MCP server types.
 *
 * `ServerContext` is the dependency bag that every tool handler receives.
 * Tools never reach into module-level globals — all their dependencies
 * arrive through this context, which makes them trivial to unit test.
 */

import type { z } from 'zod';
import type { ProjectStore } from '../store/project-store.js';
import type { DiagramStore } from '../store/diagram-store.js';

export interface Broadcaster {
  broadcast(message: unknown): void;
}

export interface ServerContext {
  readonly projects: ProjectStore;
  readonly diagrams: DiagramStore;
  readonly bridge: Broadcaster;
  readonly dataDir: string;
}

/**
 * Definition of a single MCP tool.
 *
 * - `name` and `description` are surfaced to the AI agent via the MCP
 *   protocol.
 * - `inputShape` is a Zod raw shape (object of ZodTypes) used by the MCP
 *   SDK to derive the tool's input JSON schema and pre-parse arguments
 *   before calling the handler.
 * - `handler` does the actual work and receives the parsed input plus the
 *   server context.
 */
export interface ToolDefinition<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly title?: string;
  readonly description: string;
  readonly inputShape: Shape;
  readonly handler: (input: z.objectOutputType<Shape, z.ZodTypeAny>, ctx: ServerContext) => Promise<unknown>;
}
