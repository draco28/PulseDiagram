/**
 * MCP server factory.
 *
 * Wires a set of {@link ToolDefinition} entries into an `McpServer` from
 * the official SDK. Each tool is registered with its Zod input shape, and
 * the handler receives a parsed, typed input plus the shared server
 * context.
 *
 * Errors thrown by tool handlers — whether `ToolError` instances or plain
 * `Error`s — are converted into MCP error responses carrying the code and
 * message so the calling agent gets something actionable.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';
import { isToolError } from './errors.js';
import type { ServerContext, ToolDefinition } from './types.js';

export const SERVER_NAME = 'pulse-diagram';
export const SERVER_VERSION = '0.1.0';

export interface CreateMcpServerOptions {
  readonly context: ServerContext;
  readonly tools: ReadonlyArray<ToolDefinition<z.ZodRawShape>>;
}

export interface McpServerHandle {
  readonly server: McpServer;
  /** Wire an existing transport to the server. */
  connect(transport: Transport): Promise<void>;
  /** Shortcut: connect a stdio transport on the current process. */
  connectStdio(): Promise<void>;
}

export function createMcpServer(options: CreateMcpServerOptions): McpServerHandle {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} } },
  );

  for (const tool of options.tools) {
    registerTool(server, tool, options.context);
  }

  return {
    server,
    connect: (transport) => server.connect(transport),
    connectStdio: () => server.connect(new StdioServerTransport()),
  };
}

// ---------------------------------------------------------------------------
// Tool registration
// ---------------------------------------------------------------------------

function registerTool<Shape extends z.ZodRawShape>(
  server: McpServer,
  tool: ToolDefinition<Shape>,
  context: ServerContext,
): void {
  // The SDK's tool callback type is an auto-inferred generic that doesn't
  // compose well with our ToolDefinition generic, so we adapt the callback
  // via an untyped intermediate. The runtime shape is validated by the SDK
  // against the registered Zod input shape before the callback runs.
  const callback = async (input: unknown): Promise<CallToolResult> => {
    try {
      const result = await tool.handler(
        input as z.objectOutputType<Shape, z.ZodTypeAny>,
        context,
      );
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        structuredContent: result as Record<string, unknown>,
      };
    } catch (err) {
      return formatErrorResponse(err);
    }
  };

  server.registerTool(
    tool.name,
    {
      ...(tool.title !== undefined && { title: tool.title }),
      description: tool.description,
      inputSchema: tool.inputShape,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    callback as any,
  );
}

function formatErrorResponse(err: unknown): CallToolResult {
  if (isToolError(err)) {
    const payload: Record<string, unknown> = { error: err.code, message: err.message };
    if (err.details !== undefined) {
      payload.details = err.details;
    }
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    };
  }
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      { type: 'text', text: JSON.stringify({ error: 'internal_error', message }, null, 2) },
    ],
  };
}
