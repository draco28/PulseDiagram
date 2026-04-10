/**
 * Minimal CLI argument parser.
 *
 * Exposed as a pure function for testability — no process.argv access,
 * no process.exit. The `runCli` entry point in `cli.ts` wires this up.
 */

export type Command = 'serve' | 'export' | 'help' | 'version';

export interface ParsedArgs {
  readonly command: Command;
  readonly port: number;
  readonly dataDir?: string;
  readonly open: boolean;
  readonly inputFile?: string;
  readonly outputFile?: string;
  readonly format?: 'svg' | 'json';
}

export const DEFAULT_PORT = 3000;

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const command = (argv[0] ?? 'help') as string;

  if (command === '--help' || command === '-h' || command === 'help') {
    return { command: 'help', port: DEFAULT_PORT, open: true };
  }
  if (command === '--version' || command === '-v' || command === 'version') {
    return { command: 'version', port: DEFAULT_PORT, open: true };
  }

  const flags = argv.slice(1);
  let port = DEFAULT_PORT;
  let dataDir: string | undefined;
  let open = true;
  let inputFile: string | undefined;
  let outputFile: string | undefined;
  let format: 'svg' | 'json' | undefined;

  for (let i = 0; i < flags.length; i += 1) {
    const flag = flags[i]!;
    switch (flag) {
      case '--port': {
        const value = flags[i + 1];
        if (value !== undefined) {
          const parsed = Number(value);
          if (Number.isInteger(parsed) && parsed > 0 && parsed < 65_536) {
            port = parsed;
            i += 1;
          }
        }
        break;
      }
      case '--data-dir': {
        const value = flags[i + 1];
        if (value !== undefined) {
          dataDir = value;
          i += 1;
        }
        break;
      }
      case '--no-open':
        open = false;
        break;
      case '--output':
      case '-o': {
        const value = flags[i + 1];
        if (value !== undefined) {
          outputFile = value;
          i += 1;
        }
        break;
      }
      case '--format': {
        const value = flags[i + 1];
        if (value === 'svg' || value === 'json') {
          format = value;
          i += 1;
        }
        break;
      }
      default:
        if (!flag.startsWith('-') && inputFile === undefined) {
          inputFile = flag;
        }
        break;
    }
  }

  if (command === 'serve') {
    const parsed: ParsedArgs = { command: 'serve', port, open };
    if (dataDir !== undefined) {
      return { ...parsed, dataDir };
    }
    return parsed;
  }
  if (command === 'export') {
    const parsed: ParsedArgs = { command: 'export', port, open };
    if (dataDir !== undefined) (parsed as { dataDir?: string }).dataDir = dataDir;
    if (inputFile !== undefined) (parsed as { inputFile?: string }).inputFile = inputFile;
    if (outputFile !== undefined) (parsed as { outputFile?: string }).outputFile = outputFile;
    (parsed as { format?: 'svg' | 'json' }).format = format ?? 'svg';
    return parsed;
  }

  return { command: 'help', port: DEFAULT_PORT, open: true };
}

export const HELP_TEXT = `Pulse Diagram — local architecture diagram renderer via MCP

Usage:
  pulse-diagram <command> [options]

Commands:
  serve              Start the HTTP + WebSocket + MCP stdio server
  export <file>      Export a JSON diagram to SVG (no server, one-shot)
  help               Show this help text
  version            Show the version

Options:
  --port <number>    HTTP/WebSocket port (default: 3000)
  --data-dir <path>  Data directory (default: ~/.pulse-diagram)
  --no-open          Do not open the browser on start
  --format <svg|json>  Export format (default: svg)
  --output <path>    Output file path for export
`;
