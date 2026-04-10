// @pulse-diagram/mcp public API

// Store
export {
  createProjectStore,
  type ProjectStore,
  type CreateProjectInput,
} from './store/project-store.js';
export {
  createDiagramStore,
  type DiagramStore,
  type CreateDiagramInput,
  type UpdateDiagramInput,
} from './store/diagram-store.js';
export type { Project, CreatedProject, DiagramFile, StoreOptions } from './store/types.js';
export { slugify, ensureUniqueSlug } from './store/slug.js';

// Server
export {
  createMcpServer,
  SERVER_NAME,
  SERVER_VERSION,
  type McpServerHandle,
  type CreateMcpServerOptions,
} from './server/server.js';
export { ToolError, isToolError, type ToolErrorCode } from './server/errors.js';
export type { ServerContext, ToolDefinition, Broadcaster } from './server/types.js';

// Tools
export {
  createProjectTool,
  listProjectsTool,
  deleteProjectTool,
  projectTools,
} from './tools/project-tools.js';
export {
  createDiagramTool,
  updateDiagramTool,
  getDiagramStateTool,
  listDiagramsTool,
  deleteDiagramTool,
  diagramTools,
} from './tools/diagram-tools.js';
export { exportDiagramTool, importDiagramTool, exportTools } from './tools/export-tools.js';
export {
  applyOperations,
  type DiagramOperation,
  type OperationResult,
} from './tools/operations.js';

// Bridge
export { createBridge, type Bridge, type ClientMessageHandler } from './bridge/bridge.js';
export { createClientMessageHandler } from './bridge/client-handler.js';
export type { WSMessage, WSClientMessage } from './bridge/types.js';

// HTTP
export {
  startHttpServer,
  type HttpServerOptions,
  type HttpServerHandle,
} from './http/server.js';
export { createApiRouter } from './http/routes.js';
