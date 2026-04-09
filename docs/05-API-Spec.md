# API Specification

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Protocol**: MCP (stdio) + WebSocket + HTTP

---

## 1. Overview

Pulse Diagram exposes three interfaces, all served from a single Node.js process:

| Interface | Protocol | Purpose | Consumer |
|-----------|----------|---------|----------|
| MCP | stdio (stdin/stdout) | Diagram CRUD operations | AI coding agent (Claude Code) |
| WebSocket | ws:// on same port | Real-time bidirectional updates | Browser UI |
| HTTP | http://localhost:3000 | Serve React SPA + REST | Browser |

---

## 2. MCP Tool API

All tools registered via `@modelcontextprotocol/sdk` over stdio transport.

### 2.1 Project Management

#### `create_project`

```
Input:  { name: string, description?: string }
Output: { projectId: string, name: string, path: string }
```

Creates a new project directory at `~/.pulse-diagram/projects/{slug}/`. Returns the generated slug ID.

#### `list_projects`

```
Input:  {}
Output: { projects: [{ id: string, name: string, diagramCount: number, updatedAt: string }] }
```

#### `delete_project`

```
Input:  { projectId: string }
Output: { deleted: true, diagramsRemoved: number }
```

Deletes the project directory and all contained diagrams. Irreversible.

### 2.2 Diagram CRUD

#### `create_diagram`

```
Input:  { projectId: string, schema: DiagramSchema }
Output: { diagramId: string, projectId: string, nodeCount: number, edgeCount: number, groupCount: number, warnings: string[] }
```

**Side Effects**:
1. Schema validated (errors reject, warnings returned)
2. ELK.js layout computed
3. DiagramFile written to filesystem
4. Thumbnail SVG generated
5. WebSocket broadcasts `diagram_created`
6. Browser navigates to new diagram canvas

#### `update_diagram`

```
Input:  { diagramId: string, operations: Operation[] }
Output: { applied: number, failed: number, errors: string[], warnings: string[] }

Operation: { op: "add_node" | "update_node" | "remove_node" | "add_edge" | "update_edge" | "remove_edge" | "add_group" | "update_group" | "remove_group", data: object }
```

Operations applied in order. Atomic per-item, not transactional across the array. Failed operations don't roll back successful ones.

**For `add_*`**: `data` is a full Node/Edge/Group object.
**For `update_*`**: `data` is `{ id: string, ...partial fields }` (only changed fields).
**For `remove_*`**: `data` is `{ id: string }`.

#### `get_diagram_state`

```
Input:  { diagramId: string, include?: "schema" | "summary" | "both" }
Output (both): { summary: { nodeCount, edgeCount, groupCount, nodeIds[], edgeIds[], groupIds[] }, schema: DiagramSchema }
Output (summary): { summary: { ... } }
Output (schema): { schema: DiagramSchema }
```

The `summary` mode exists for token efficiency — agents can check "does node X exist?" without pulling the full schema.

#### `list_diagrams`

```
Input:  { projectId: string }
Output: { diagrams: [{ id: string, title: string, nodeCount: number, updatedAt: string }] }
```

#### `delete_diagram`

```
Input:  { diagramId: string }
Output: { deleted: true }
```

### 2.3 Export & Import

#### `export_diagram`

```
Input:  { diagramId: string, format: "svg" | "png" | "pdf" | "json", outputPath?: string }
Output: { path: string, size: number, format: string }
```

**Format Details**:
- **SVG**: Self-contained with embedded styles, dark background, inline icon paths
- **PNG**: 2x resolution (retina) via resvg-js
- **PDF**: Single-page vector PDF via pdf-lib
- **JSON**: Raw DiagramSchema with metadata

Default output path: `./diagram-{id}.{format}`

#### `import_diagram`

```
Input:  { projectId: string, filePath: string }
Output: { diagramId: string, title: string, nodeCount: number }
```

Reads a JSON file, validates the schema, and creates a new diagram in the project.

---

## 3. WebSocket Protocol

WebSocket server runs on the same port as HTTP (Express upgrade path).

### 3.1 Server → Browser Messages

```typescript
type WSMessage =
  | { type: "diagram_created"; projectId: string; diagramId: string; schema: DiagramSchema }
  | { type: "diagram_updated"; diagramId: string; schema: DiagramSchema }
  | { type: "diagram_deleted"; diagramId: string }
  | { type: "project_created"; project: Project }
  | { type: "project_deleted"; projectId: string }
  | { type: "navigate"; target: "dashboard" | "project" | "diagram"; projectId?: string; diagramId?: string };
```

### 3.2 Browser → Server Messages

```typescript
type WSClientMessage =
  | { type: "node_updated"; diagramId: string; nodeId: string; changes: Partial<Node> }
  | { type: "edge_updated"; diagramId: string; edgeId: string; changes: Partial<Edge> }
  | { type: "group_updated"; diagramId: string; groupId: string; changes: Partial<Group> }
  | { type: "node_moved"; diagramId: string; nodeId: string; x: number; y: number }
  | { type: "relayout"; diagramId: string }
  | { type: "export_request"; diagramId: string; format: "svg" | "png" | "pdf" | "json" };
```

### 3.3 Connection Lifecycle

1. Browser connects to `ws://localhost:3000` on page load
2. Server sends current state (project list or diagram schema depending on route)
3. Bidirectional messages flow during session
4. Browser reconnects automatically on disconnect

---

## 4. HTTP REST Endpoints

Minimal REST API for initial page load (before WebSocket is established):

| Method | Path | Response | Purpose |
|--------|------|----------|---------|
| GET | `/` | React SPA (index.html) | Serve the application |
| GET | `/api/projects` | `Project[]` | Dashboard initial data |
| GET | `/api/projects/:id` | `Project & { diagrams: DiagramFile[] }` | Project view initial data |
| GET | `/api/diagrams/:id` | `DiagramFile` | Diagram canvas initial data |
| GET | `/api/health` | `{ status: "ok" }` | Health check |

All subsequent updates flow via WebSocket, not HTTP polling.

---

## 5. Tool Surface Summary

| Tool | Primary Input | Purpose | When Agent Uses It |
|------|--------------|---------|-------------------|
| `create_project` | name, description | New project folder | Organizing new work |
| `list_projects` | — | Dashboard view | Orientation |
| `delete_project` | projectId | Remove project + diagrams | Cleanup |
| `create_diagram` | projectId, schema | New diagram from full schema | First generation |
| `update_diagram` | diagramId, operations[] | Incremental changes | Iteration, refinement |
| `get_diagram_state` | diagramId, include? | Read current state | Before changes, verifying |
| `list_diagrams` | projectId | List diagrams in project | Browsing |
| `delete_diagram` | diagramId | Remove diagram | Cleanup |
| `export_diagram` | diagramId, format | Save to file | User asks to save/share |
| `import_diagram` | projectId, filePath | Load external JSON | Resuming, importing |

---

## 6. Error Handling

### MCP Tool Errors

| Error | Cause | HTTP-equivalent |
|-------|-------|----------------|
| `project_not_found` | Invalid projectId | 404 |
| `diagram_not_found` | Invalid diagramId | 404 |
| `validation_error` | Schema fails validation | 400 |
| `slug_collision` | Project name already exists | 409 |
| `filesystem_error` | Disk write failure | 500 |

### WebSocket Errors

Invalid messages are logged server-side and silently dropped. No error response to the browser — the UI state simply doesn't change.

---

*End of API Specification*
