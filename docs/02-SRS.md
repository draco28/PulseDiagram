# Software Requirements Specification (SRS)

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Standard**: Based on IEEE 830
> **Status**: Ready for Implementation

---

## 1. Introduction

### 1.1 Purpose

This SRS defines the functional and non-functional requirements for Pulse Diagram v1.0 (MVP), a local-only developer tool that renders architecture diagrams from structured JSON schemas via the Model Context Protocol (MCP).

### 1.2 Scope

Pulse Diagram is a TypeScript monorepo containing three packages:
- `@pulse-diagram/core` — Schema validation, ELK.js layout, export (SVG/PNG/PDF)
- `@pulse-diagram/mcp` — MCP stdio server, Express HTTP server, WebSocket server, filesystem store
- `@pulse-diagram/ui` — Vite + React + React Flow interactive canvas

### 1.3 Definitions

| Term | Definition |
|------|-----------|
| MCP | Model Context Protocol — standard for AI agent ↔ tool communication |
| DiagramSchema | Structured JSON describing nodes, edges, and groups |
| ELK.js | Eclipse Layout Kernel — deterministic graph layout engine |
| React Flow | Interactive node-based UI library (Xyflow) |

---

## 2. Functional Requirements

### 2.1 Project Management

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-001 | System shall create projects with a name and optional description | P0 | F-006 |
| FR-002 | System shall generate URL-safe slug IDs from project names | P0 | F-006 |
| FR-003 | System shall list all projects with diagram counts and timestamps | P0 | F-006 |
| FR-004 | System shall delete a project and all its diagrams | P0 | F-006 |
| FR-005 | System shall persist projects as JSON files at `~/.pulse-diagram/projects/{id}/project.json` | P0 | F-006 |

### 2.2 Diagram CRUD

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-010 | System shall create a diagram from a full DiagramSchema JSON | P0 | F-001 |
| FR-011 | System shall validate schema on create (reject errors, return warnings) | P0 | F-001 |
| FR-012 | System shall support incremental updates via ordered operations array | P0 | F-001 |
| FR-013 | Operations: add_node, update_node, remove_node, add_edge, update_edge, remove_edge, add_group, update_group, remove_group | P0 | F-001 |
| FR-014 | System shall return current diagram state (full schema or summary) | P0 | F-001 |
| FR-015 | System shall list all diagrams within a project | P0 | F-006 |
| FR-016 | System shall delete a diagram | P0 | F-006 |
| FR-017 | System shall auto-generate thumbnail SVG (300x200) on create/update | P1 | F-009 |

### 2.3 Schema Validation

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-020 | System shall reject schemas with duplicate node/group/edge IDs | P0 | F-001 |
| FR-021 | System shall reject edges referencing nonexistent node/group IDs | P0 | F-001 |
| FR-022 | System shall reject group parent cycles | P0 | F-001 |
| FR-023 | System shall reject missing required fields (id, label, shape on nodes; id, label, order, style on groups; from, to, style, arrowHead on edges) | P0 | F-001 |
| FR-024 | System shall warn on: node referencing nonexistent group, multiple edges between same endpoints without explicit IDs, empty groups, unknown color/icon values | P0 | F-001 |

### 2.4 Layout Engine

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-030 | System shall compute node positions using ELK.js layered algorithm | P0 | F-002 |
| FR-031 | System shall support nested group hierarchies via ELK compound nodes | P0 | F-002 |
| FR-032 | System shall respect diagram-level direction (TB, BT, LR, RL) | P0 | F-002 |
| FR-033 | System shall respect group-level direction overrides | P0 | F-002 |
| FR-034 | System shall respect group order field for stacking | P0 | F-002 |
| FR-035 | System shall route edges to group boundaries when targeting groups | P0 | F-002 |
| FR-036 | System shall handle parallel edges between same node pair without overlap | P0 | F-002 |

### 2.5 Export

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-040 | System shall export diagrams as self-contained SVG with embedded styles | P0 | F-005 |
| FR-041 | System shall export diagrams as PNG at 2x resolution via resvg-js | P0 | F-005 |
| FR-042 | System shall export diagrams as single-page vector PDF via pdf-lib | P0 | F-005 |
| FR-043 | System shall export diagrams as raw JSON (DiagramSchema + metadata) | P0 | F-005 |
| FR-044 | System shall import diagrams from JSON files into projects | P1 | F-010 |

### 2.6 Real-Time Communication

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-050 | System shall broadcast WebSocket events on diagram create/update/delete | P0 | F-007 |
| FR-051 | System shall broadcast WebSocket events on project create/delete | P0 | F-007 |
| FR-052 | System shall accept UI edit messages via WebSocket (node_updated, edge_updated, group_updated, node_moved, relayout, export_request) | P0 | F-004 |
| FR-053 | System shall persist UI edits to filesystem and in-memory state | P0 | F-004 |
| FR-054 | System shall send navigate events to direct browser to specific views | P0 | F-007 |

### 2.7 User Interface

| ID | Requirement | Priority | Traces To |
|----|------------|----------|-----------|
| FR-060 | System shall render a Dashboard view with project cards grid | P0 | F-003 |
| FR-061 | System shall render a Project View with diagram cards and thumbnails | P0 | F-003 |
| FR-062 | System shall render a Diagram Canvas with React Flow | P0 | F-003 |
| FR-063 | System shall render custom nodes with 6 shapes, icons, colors, labels, sublabels, annotations | P0 | F-008 |
| FR-064 | System shall render custom edges with 3 line styles, arrow heads/tails, labels, colors | P0 | F-008 |
| FR-065 | System shall render groups as colored, bordered rectangles with labels | P0 | F-008 |
| FR-066 | System shall provide a collapsible property sidebar for selected elements | P0 | F-004 |
| FR-067 | System shall provide toolbar with re-layout, export dropdown, minimap toggle | P0 | F-003 |
| FR-068 | System shall provide breadcrumb navigation between views | P0 | F-003 |

---

## 3. Non-Functional Requirements

| ID | Category | Requirement | Target |
|----|----------|------------|--------|
| NFR-001 | Performance | ELK.js layout for 50-node diagram | <500ms |
| NFR-002 | Performance | React Flow initial render | <200ms |
| NFR-003 | Performance | MCP call to browser render latency | <100ms |
| NFR-004 | Performance | Canvas pan/zoom frame rate | 60fps |
| NFR-005 | Performance | SVG export generation | <1s |
| NFR-006 | Performance | PNG export generation | <3s |
| NFR-007 | Performance | Dashboard load (20 projects) | <500ms |
| NFR-008 | Usability | Zero-configuration startup | `npx pulse-diagram serve` starts everything |
| NFR-009 | Usability | Browser auto-opens on first run | localhost:3000 |
| NFR-010 | Security | HTTP/WS servers bind to localhost only | 127.0.0.1 |
| NFR-011 | Security | Schema input validated via Zod | All JSON validated before processing |
| NFR-012 | Security | Filesystem paths sanitized | No directory traversal via slugified IDs |
| NFR-013 | Portability | Cross-platform Node.js | macOS, Linux, Windows |
| NFR-014 | Portability | Browser support | Chrome, Firefox (desktop) |
| NFR-015 | Maintainability | One-way dependency flow | UI → Core ← MCP |
| NFR-016 | Reliability | Filesystem write-through cache | In-memory state + disk persist on every mutation |
| NFR-017 | Scalability | Bundle size | <500KB gzipped initial load |

---

## 4. Data Requirements

### 4.1 Data Models

**Project**
```
{ id: string, name: string, description?: string, createdAt: ISO8601, updatedAt: ISO8601 }
```

**DiagramFile**
```
{ id: string, projectId: string, title: string, description?: string, schema: DiagramSchema, thumbnail?: string, createdAt: ISO8601, updatedAt: ISO8601 }
```

**DiagramSchema**
```
{ id: string, title: string, description?: string, direction: TB|BT|LR|RL, nodes: Node[], edges: Edge[], groups: Group[] }
```

### 4.2 Storage

- Location: `~/.pulse-diagram/` (configurable via `--data-dir` or `PULSE_DIAGRAM_DATA_DIR`)
- Format: Plain JSON files, one per project/diagram
- Persistence: Write-through (in-memory + filesystem)
- No database, no external storage

---

## 5. Interface Requirements

### 5.1 MCP Stdio Interface

10 tools registered via `@modelcontextprotocol/sdk` over stdio transport:
`create_project`, `list_projects`, `delete_project`, `create_diagram`, `update_diagram`, `get_diagram_state`, `list_diagrams`, `delete_diagram`, `export_diagram`, `import_diagram`

### 5.2 WebSocket Interface

- Server → Browser: `diagram_created`, `diagram_updated`, `diagram_deleted`, `project_created`, `project_deleted`, `navigate`
- Browser → Server: `node_updated`, `edge_updated`, `group_updated`, `node_moved`, `relayout`, `export_request`

### 5.3 HTTP Interface

- Express serves Vite-built React SPA on `localhost:3000`
- REST endpoints for initial data fetch (project list, diagram data)

---

## 6. Use Cases

### UC-001: Create Diagram via AI Agent

**Actor**: Developer (via Claude Code)
**Precondition**: `pulse-diagram serve` is running
**Flow**:
1. Developer describes architecture to Claude Code
2. Claude Code calls `create_project` MCP tool
3. Claude Code calls `create_diagram` with DiagramSchema JSON
4. Server validates schema, runs ELK.js layout, persists to filesystem
5. Server broadcasts `diagram_created` via WebSocket
6. Browser renders diagram on React Flow canvas
**Postcondition**: Diagram visible in browser, JSON file on disk

### UC-002: Edit Diagram in Browser

**Actor**: Developer (via browser UI)
**Precondition**: Diagram is rendered on canvas
**Flow**:
1. Developer clicks a node
2. Property sidebar opens showing node properties
3. Developer changes label/color/shape
4. Browser sends `node_updated` via WebSocket
5. Server updates in-memory state and filesystem
6. Subsequent `get_diagram_state` MCP calls reflect the change
**Postcondition**: Diagram updated in browser, on disk, and in MCP state

### UC-003: Export Diagram

**Actor**: Developer (via browser toolbar or MCP)
**Precondition**: Diagram exists
**Flow**:
1. Developer clicks Export → SVG (or agent calls `export_diagram`)
2. Server generates SVG from current schema via core export module
3. File written to specified path (or default location)
4. Browser triggers download (if via UI)
**Postcondition**: Export file exists on filesystem

---

*End of SRS*
