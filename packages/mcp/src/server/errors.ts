/**
 * Typed errors for MCP tool handlers.
 *
 * Tool handlers throw these errors to signal specific failure modes. The
 * server translates them into MCP error responses with actionable messages.
 */

export type ToolErrorCode =
  | 'project_not_found'
  | 'diagram_not_found'
  | 'validation_error'
  | 'slug_collision'
  | 'filesystem_error'
  | 'invalid_input'
  | 'unsupported_format';

export class ToolError extends Error {
  public readonly code: ToolErrorCode;
  public readonly details?: readonly string[];

  public constructor(code: ToolErrorCode, message: string, details?: readonly string[]) {
    super(message);
    this.code = code;
    this.name = 'ToolError';
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export function isToolError(err: unknown): err is ToolError {
  return err instanceof ToolError;
}
