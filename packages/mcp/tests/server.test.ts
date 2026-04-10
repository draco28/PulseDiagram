import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { createMcpServer, ToolError, SERVER_NAME, SERVER_VERSION } from '../src/index.js';
import type { ServerContext, ToolDefinition } from '../src/index.js';

const stubContext: ServerContext = {
  projects: {} as never,
  diagrams: {} as never,
  bridge: { broadcast: () => {} },
  dataDir: '/tmp',
};

async function startTestClient(tools: ReadonlyArray<ToolDefinition<z.ZodRawShape>>): Promise<Client> {
  const handle = createMcpServer({ context: stubContext, tools });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await Promise.all([client.connect(clientTransport), handle.connect(serverTransport)]);
  return client;
}

describe('createMcpServer', () => {
  it('registers tools and exposes them via listTools', async () => {
    const echoTool: ToolDefinition<{ message: z.ZodString }> = {
      name: 'echo',
      description: 'Echo the input back as JSON.',
      inputShape: { message: z.string() },
      handler: async (input) => ({ echoed: input.message }),
    };

    const client = await startTestClient([echoTool]);

    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name)).toContain('echo');

    const result = await client.callTool({ name: 'echo', arguments: { message: 'hi' } });
    expect(result.structuredContent).toEqual({ echoed: 'hi' });
    await client.close();
  });

  it('returns a structured error payload when a ToolError is thrown', async () => {
    const failingTool: ToolDefinition<z.ZodRawShape> = {
      name: 'fails',
      description: 'Always fails.',
      inputShape: {},
      handler: async () => {
        throw new ToolError('project_not_found', 'Project missing');
      },
    };

    const client = await startTestClient([failingTool]);
    const result = await client.callTool({ name: 'fails', arguments: {} });
    expect(result.isError).toBe(true);
    const content = result.content as Array<{ type: string; text: string }>;
    const payload = JSON.parse(content[0]!.text);
    expect(payload.error).toBe('project_not_found');
    expect(payload.message).toBe('Project missing');
    await client.close();
  });

  it('wraps unknown errors in an internal_error response', async () => {
    const boomTool: ToolDefinition<z.ZodRawShape> = {
      name: 'boom',
      description: 'Throws a plain error.',
      inputShape: {},
      handler: async () => {
        throw new Error('oops');
      },
    };

    const client = await startTestClient([boomTool]);
    const result = await client.callTool({ name: 'boom', arguments: {} });
    expect(result.isError).toBe(true);
    const content = result.content as Array<{ type: string; text: string }>;
    const payload = JSON.parse(content[0]!.text);
    expect(payload.error).toBe('internal_error');
    expect(payload.message).toBe('oops');
    await client.close();
  });

  it('exposes SERVER_NAME and SERVER_VERSION constants', () => {
    expect(SERVER_NAME).toBe('pulse-diagram');
    expect(SERVER_VERSION).toBe('0.1.0');
  });
});
