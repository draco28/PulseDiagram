/**
 * CLI entry point.
 *
 * Wires the argument parser into the store/server/HTTP stack. Exposed as
 * an async function so the bin script can invoke it and so tests can
 * drive it without spawning a subprocess.
 *
 * `runCli` returns a teardown function for long-running commands (serve)
 * or `undefined` for one-shot commands (export, help, version).
 */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DiagramSchemaSchema,
  exportSvg,
  type DiagramSchema,
} from '@pulse-diagram/core';
import { createProjectStore } from '../store/project-store.js';
import { createDiagramStore } from '../store/diagram-store.js';
import {
  createMcpServer,
  SERVER_VERSION,
} from '../server/server.js';
import type { ServerContext, ToolDefinition } from '../server/types.js';
import { projectTools } from '../tools/project-tools.js';
import { diagramTools } from '../tools/diagram-tools.js';
import { exportTools } from '../tools/export-tools.js';
import { startHttpServer, type HttpServerHandle } from '../http/server.js';
import { HELP_TEXT, parseArgs, type ParsedArgs } from './args.js';
import type { z } from 'zod';

export interface CliOptions {
  readonly argv: readonly string[];
  readonly stdout?: (line: string) => void;
  readonly stderr?: (line: string) => void;
  /** Provided by tests to skip connecting the MCP stdio transport. */
  readonly skipStdio?: boolean;
}

export type CliTeardown = () => Promise<void>;

export async function runCli(options: CliOptions): Promise<CliTeardown | undefined> {
  const stdout = options.stdout ?? ((line) => process.stdout.write(`${line}\n`));
  const stderr = options.stderr ?? ((line) => process.stderr.write(`${line}\n`));
  const args = parseArgs(options.argv);

  switch (args.command) {
    case 'help':
      stdout(HELP_TEXT);
      return undefined;
    case 'version':
      stdout(SERVER_VERSION);
      return undefined;
    case 'serve':
      return startServeCommand(args, { skipStdio: options.skipStdio ?? false });
    case 'export':
      await runExportCommand(args, stdout, stderr);
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// serve
// ---------------------------------------------------------------------------

async function startServeCommand(
  args: ParsedArgs,
  { skipStdio }: { skipStdio: boolean },
): Promise<CliTeardown> {
  const dataDir = args.dataDir ?? join(homedir(), '.pulse-diagram');

  const projects = await createProjectStore({ dataDir });
  const diagrams = await createDiagramStore({ dataDir });

  const placeholderContext: ServerContext = {
    projects,
    diagrams,
    bridge: { broadcast: () => {} },
    dataDir,
  };

  const staticDir = resolveUiStaticDir();
  const http: HttpServerHandle = await startHttpServer({
    context: placeholderContext,
    port: args.port,
    ...(staticDir !== undefined && { staticDir }),
  });

  // Rebind the context to the real bridge now that the HTTP server owns it.
  const context: ServerContext = {
    projects,
    diagrams,
    bridge: http.bridge,
    dataDir,
  };
  (placeholderContext as { bridge: ServerContext['bridge'] }).bridge = http.bridge;

  const tools: ReadonlyArray<ToolDefinition<z.ZodRawShape>> = [
    ...projectTools,
    ...diagramTools,
    ...exportTools,
  ];

  const mcp = createMcpServer({ context, tools });
  if (!skipStdio) {
    await mcp.connectStdio();
  }

  return async () => {
    await mcp.server.close();
    await http.close();
  };
}

/**
 * Locate the built UI assets. In development, this lives at
 * `packages/ui/dist` relative to the mcp package; in the published npm
 * package, the UI will be bundled alongside the mcp output.
 */
function resolveUiStaticDir(): string | undefined {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    // Monorepo layout: dist/cli/cli.js -> ../../../ui/dist
    resolve(here, '..', '..', '..', 'ui', 'dist'),
    // Installed layout: dist/cli/cli.js -> ../ui-dist (future)
    resolve(here, '..', 'ui-dist'),
  ];
  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// export
// ---------------------------------------------------------------------------

async function runExportCommand(
  args: ParsedArgs,
  stdout: (line: string) => void,
  stderr: (line: string) => void,
): Promise<void> {
  if (args.inputFile === undefined) {
    stderr('Error: export requires an input file path');
    return;
  }
  const input = isAbsolute(args.inputFile)
    ? args.inputFile
    : resolve(process.cwd(), args.inputFile);

  const raw = await readFile(input, 'utf-8');
  const parsed = JSON.parse(raw) as unknown;
  const candidate =
    typeof parsed === 'object' && parsed !== null && 'schema' in parsed
      ? (parsed as { schema: unknown }).schema
      : parsed;
  const schemaParse = DiagramSchemaSchema.safeParse(candidate);
  if (!schemaParse.success) {
    stderr(`Error: file is not a valid DiagramSchema (${schemaParse.error.issues.length} issues)`);
    return;
  }

  const schema: DiagramSchema = schemaParse.data;
  const format = args.format ?? 'svg';
  const content =
    format === 'svg' ? await exportSvg(schema) : JSON.stringify(schema, null, 2);

  const output =
    args.outputFile ??
    resolve(process.cwd(), `diagram-${schema.id}.${format}`);
  await writeFile(output, content, 'utf-8');
  stdout(`Wrote ${output}`);
}
