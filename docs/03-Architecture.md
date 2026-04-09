# System Architecture Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Model**: C4 Architecture Model

---

## 1. System Context (C4 Level 1)

Pulse Diagram sits between an AI coding agent and the developer's browser:

```
┌─────────────────┐         ┌──────────────────────────┐         ┌──────────────┐
│  AI Coding      │  stdio  │  Pulse Diagram           │  HTTP/  │  Developer's │
│  Agent          │◄───────►│  (Single Node.js Process) │  WS     │  Browser     │
│  (Claude Code)  │   MCP   │                          │◄───────►│  (React UI)  │
└─────────────────┘         └──────────────────────────┘         └──────────────┘
                                       │
                                       │ fs read/write
                                       ▼
                            ┌──────────────────────────┐
                            │  Local Filesystem        │
                            │  ~/.pulse-diagram/       │
                            │  (JSON files)            │
                            └──────────────────────────┘
```

**Actors**:
- **AI Agent**: Generates diagram schemas via MCP tool calls
- **Developer**: Views and edits diagrams in the browser UI
- **Filesystem**: Persistent storage for project/diagram JSON files

**Key Constraint**: Everything runs locally. No network calls, no cloud services, no databases.

---

## 2. Container Diagram (C4 Level 2)

A single Node.js process hosts three containers:

```
┌───────────────────────────────────────────────┐
│  Node.js Process                              │
│                                               │
│  ┌─────────────────────┐                      │
│  │  MCP Server         │  stdio transport     │
│  │  (@pulse-diagram/   │◄──── Claude Code     │
│  │   mcp)              │                      │
│  └──────────┬──────────┘                      │
│             │                                 │
│             │  shared in-memory state          │
│             │                                 │
│  ┌──────────▼──────────┐                      │
│  │  HTTP Server        │                      │
│  │  (Express)          │──── serves React SPA │
│  └──────────┬──────────┘                      │
│  ┌──────────▼──────────┐                      │
│  │  WebSocket Server   │                      │
│  │  (ws)               │◄──► Browser          │
│  └─────────────────────┘                      │
└───────────────────────────────────────────────┘
```

**Shared In-Memory State**: The MCP server, HTTP server, and WebSocket server share the same JavaScript objects in memory. When the MCP handler creates a diagram, the WebSocket broadcaster can immediately push it to the browser — zero serialization latency.

---

## 3. Component Diagram (C4 Level 3)

### 3.1 Package Architecture

```
pulse-diagram/
├── packages/
│   ├── core/          @pulse-diagram/core
│   ├── mcp/           @pulse-diagram/mcp
│   └── ui/            @pulse-diagram/ui
```

**Dependency Flow** (strict one-way):
```
  UI ──────► Core ◄────── MCP
  (imports)         (imports)
```

Core has zero dependencies on UI or MCP. This enables future extraction into PulseProject.

### 3.2 @pulse-diagram/core Components

| Component | Responsibility |
|-----------|---------------|
| `schema/types.ts` | DiagramSchema, Node, Edge, Group TypeScript interfaces |
| `schema/validate.ts` | Schema validation (errors + warnings) |
| `schema/defaults.ts` | Default values, auto-ID generation |
| `layout/elk-layout.ts` | ELK.js integration, schema → positioned nodes/edges |
| `layout/types.ts` | PositionedNode, PositionedEdge, PositionedGroup |
| `export/svg.ts` | Schema → self-contained SVG string |
| `export/png.ts` | SVG → PNG via resvg-js (Rust WASM) |
| `export/pdf.ts` | SVG → PDF via pdf-lib |
| `export/mermaid.ts` | Schema → Mermaid syntax (lossy, v2) |
| `palette.ts` | Named color → hex mapping (node fills, group bg, borders) |
| `icons.ts` | Icon ID → SVG path data (38 curated icons) |
| `thumbnail.ts` | Generate simplified 300x200 preview SVG |

### 3.3 @pulse-diagram/mcp Components

| Component | Responsibility |
|-----------|---------------|
| `server.ts` | McpServer setup, tool registration |
| `tools/project-tools.ts` | create_project, list_projects, delete_project |
| `tools/diagram-tools.ts` | create_diagram, update_diagram, get_diagram_state, delete_diagram |
| `tools/export-tools.ts` | export_diagram, import_diagram |
| `tools/list-tools.ts` | list_diagrams |
| `store/project-store.ts` | Filesystem CRUD for projects |
| `store/diagram-store.ts` | Filesystem CRUD for diagrams |
| `bridge.ts` | WebSocket broadcaster |

### 3.4 @pulse-diagram/ui Components

| Component | Responsibility |
|-----------|---------------|
| `App.tsx` | Root component, routing between views |
| `components/Dashboard.tsx` | Project cards grid |
| `components/ProjectView.tsx` | Diagram cards within project |
| `components/DiagramCanvas.tsx` | React Flow canvas |
| `components/PropertySidebar.tsx` | Editable node/edge/group properties |
| `components/Toolbar.tsx` | Export, re-layout, minimap toggle |
| `components/nodes/CustomNode.tsx` | Renders 6 shapes with icons/labels |
| `components/nodes/CustomEdge.tsx` | Renders edge styles and labels |
| `hooks/useWebSocket.ts` | WebSocket connection to server |
| `hooks/useDiagramState.ts` | Reactive diagram state via Zustand |
| `layout/elk-react.ts` | Bridge ELK output → React Flow nodes |

---

## 4. Runtime Architecture

### 4.1 Process Model

Single Node.js process, single thread (event loop). No clustering, no workers. Adequate for local-only use.

### 4.2 Data Flow: MCP → Browser

```
1. Claude Code sends MCP tool call (stdin)
2. MCP server parses tool call
3. Tool handler validates input
4. Core validates DiagramSchema (if applicable)
5. Core runs ELK.js layout
6. Store persists to filesystem
7. Bridge broadcasts WebSocket event
8. Browser receives event
9. Zustand store updates
10. React Flow re-renders
```

Latency budget: steps 1-10 should complete in <200ms for 50-node diagrams.

### 4.3 Data Flow: Browser → Server

```
1. User edits property in sidebar
2. React component sends WebSocket message
3. Server receives and validates message
4. Server updates in-memory state
5. Server persists to filesystem
6. Subsequent MCP get_diagram_state reflects the change
```

### 4.4 Startup Sequence

```
1. npx pulse-diagram serve [--port 3000] [--data-dir ~/.pulse-diagram]
2. Read all project/diagram JSON from filesystem into memory
3. Start Express HTTP server (serves Vite-built SPA)
4. Start WebSocket server (upgrade path on same port)
5. Start MCP stdio listener (read stdin, write stdout)
6. Open browser to localhost:3000
```

---

## 5. Key Architecture Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | No embedded AI | Zero API cost. Agent gets full conversation context. |
| 2 | TypeScript monorepo | ELK.js, React Flow, MCP SDK are all JS/TS. |
| 3 | ELK.js for layout | Best auto-layout for nested group hierarchies. |
| 4 | Single process for all interfaces | Shared in-memory state = zero latency between MCP and UI. |
| 5 | Plain JSON filesystem storage | Git-trackable. No database. Claude Code can read/write directly. |
| 6 | One-way dependency flow | Core extractable into PulseProject independently. |
| 7 | Dark mode only | Consistent visual identity. No theme switching complexity. |
| 8 | Named color palette | Prevents LLM from hallucinating hex values. |
| 9 | Curated 38 icons | Smaller set = LLM never guesses wrong. |
| 10 | Localhost binding only | No network exposure for local-only tool. |

---

## 6. Future Extraction Path

Pulse Diagram is designed for eventual extraction into PulseProject:

| Module | Extracts To | Changes Needed |
|--------|------------|----------------|
| `@pulse-diagram/core` | PulseProject's diagram engine | None — zero external dependencies |
| `@pulse-diagram/mcp` | PulseProject's MCP server | Swap stdio → streamable HTTP transport |
| `@pulse-diagram/ui` | Replaced by PulseProject's UI | PulseProject has its own React app |

The strict one-way dependency flow (UI → Core ← MCP) ensures Core can be extracted without touching UI or MCP code.

---

## 7. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Language | TypeScript | 5.x | Full-stack type safety |
| Monorepo | npm workspaces | — | Three-package workspace |
| Layout | ELK.js (elkjs) | Latest | Deterministic graph layout |
| Renderer | React Flow (Xyflow) | v12+ | Interactive canvas |
| MCP | @modelcontextprotocol/sdk | Latest | MCP server implementation |
| HTTP | Express | 4.x | Serve SPA + REST endpoints |
| WebSocket | ws | Latest | Real-time bidirectional comms |
| Build | Vite | 5.x | UI bundling + dev server |
| State | Zustand | Latest | Client-side state management |
| Validation | Zod | Latest | Runtime schema validation |
| SVG→PNG | resvg-js | Latest | Rust WASM rasterizer |
| SVG→PDF | pdf-lib | Latest | PDF generation |

---

*End of Architecture Document*
