# Pulse Diagram

**Architecture diagrams from your AI agent. No GUI. No syntax. Just describe it.**

Pulse Diagram is a local-only developer tool that renders professional architecture diagrams from structured JSON schemas. Your AI coding agent (Claude Code, Cursor, etc.) generates the diagram via [MCP](https://modelcontextprotocol.io/) — the app handles layout, rendering, and interactive editing.

```
You: "Draw my system architecture with a data pipeline, API layer, and React frontend"
Agent: calls create_diagram with JSON schema
Browser: renders interactive dark-mode diagram instantly
```

---

## Why Pulse Diagram?

| Problem | Pulse Diagram |
|---------|--------------|
| draw.io / Lucidchart breaks your terminal flow | Stays in your terminal — agent generates, browser renders |
| Mermaid syntax is tedious, output is mediocre | Natural language to your agent, professional output |
| Diagrams drift from actual architecture | Update by telling your agent "add a cache layer" |
| AI tools can't generate visual diagrams | MCP bridge — agent generates JSON, app renders pixels |

**Zero AI cost** — intelligence comes from your existing AI subscription. The app is purely deterministic: JSON in, pixels out.

---

## Quick Start

```bash
# Start the diagram server
npx pulse-diagram serve

# Browser opens to localhost:3000
# Tell your AI agent to create a diagram — it appears instantly
```

### MCP Configuration

Add to your Claude Code config (`.mcp.json` or `~/.claude/mcp.json`):

```json
{
  "mcpServers": {
    "pulse-diagram": {
      "command": "npx",
      "args": ["pulse-diagram", "serve"]
    }
  }
}
```

---

## How It Works

```
┌─────────────────┐         ┌──────────────────────────┐         ┌──────────────┐
│  AI Coding      │  stdio  │  Pulse Diagram           │  HTTP/  │  Browser     │
│  Agent          │◄───────►│  (Node.js)               │  WS     │  (React UI)  │
│  (Claude Code)  │   MCP   │                          │◄───────►│  Dark Mode   │
└─────────────────┘         └──────────────────────────┘         └──────────────┘
```

1. **Agent generates** a structured JSON schema describing nodes, edges, and groups
2. **ELK.js computes** deterministic layout with nested group support
3. **React Flow renders** an interactive dark-mode canvas in your browser
4. **You refine** — edit properties, drag nodes, then export

One Node.js process. Three interfaces: MCP (stdio), HTTP (serves UI), WebSocket (real-time sync).

---

## Features

### MCP-Powered Generation
10 tools for your AI agent: create projects, generate diagrams, make incremental updates, export in multiple formats.

### Deterministic Auto-Layout
[ELK.js](https://www.eclipse.org/elk/) handles nested group hierarchies, edge routing, and stacking order. Supports TB, BT, LR, RL directions with per-group overrides.

### Interactive Dark-Mode Canvas
[React Flow](https://reactflow.dev/) canvas with pan, zoom, and drag. Property sidebar for editing labels, colors, shapes, and icons. Minimap for orientation.

### 6 Node Shapes + 38 Icons
Box, cylinder, diamond, hexagon, pill, and circle — with curated architecture icons from [Lucide](https://lucide.dev/).

### Multi-Format Export
SVG (self-contained), PNG (2x retina), PDF (vector), and JSON (git-trackable).

### Project Organization
Multiple projects, multiple diagrams per project. Plain JSON files at `~/.pulse-diagram/` — version-control friendly.

---

## Visual Design

Dark-mode optimized with a three-tier contrast system:

| Layer | Purpose | Color |
|-------|---------|-------|
| Canvas | Background | `#0D1117` |
| Groups | Subtle tint | Per-color (e.g., `#1F2D2B`) |
| Nodes | Vibrant fill | Per-color (e.g., `#4ECDC4`) |

9 named colors: red, blue, green, purple, orange, yellow, gray, cyan, pink.

---

## Architecture

TypeScript monorepo with strict one-way dependencies:

```
@pulse-diagram/ui ──► @pulse-diagram/core ◄── @pulse-diagram/mcp
     (React)              (Engine)              (MCP Server)
```

| Package | Purpose |
|---------|---------|
| `@pulse-diagram/core` | Schema validation, ELK.js layout, SVG/PNG/PDF export |
| `@pulse-diagram/mcp` | MCP server (stdio), Express HTTP, WebSocket, filesystem store |
| `@pulse-diagram/ui` | Vite + React + React Flow interactive canvas |

Core has zero dependencies on UI or MCP — designed for future extraction into [PulseProject](https://github.com/draco28).

---

## MCP Tools

| Tool | Purpose |
|------|---------|
| `create_project` | Create a new project to organize diagrams |
| `list_projects` | List all projects |
| `delete_project` | Delete a project and all its diagrams |
| `create_diagram` | Create a diagram from a full JSON schema |
| `update_diagram` | Apply incremental add/update/remove operations |
| `get_diagram_state` | Read current diagram (full schema or token-efficient summary) |
| `list_diagrams` | List diagrams in a project |
| `delete_diagram` | Delete a diagram |
| `export_diagram` | Export as SVG, PNG, PDF, or JSON |
| `import_diagram` | Import a JSON diagram into a project |

---

## Development

```bash
# Install dependencies
npm install

# Start dev mode (all packages with hot reload)
npm run dev

# Run tests
npm run test          # Vitest (unit + integration)
npm run test:e2e      # Playwright (E2E)

# Quality checks
npm run typecheck     # tsc --noEmit
npm run lint          # ESLint

# Build for production
npm run build
```

### Tech Stack

TypeScript, npm workspaces, ELK.js, React Flow (Xyflow v12+), @modelcontextprotocol/sdk, Express, ws, Vite, Zustand, Zod, resvg-js, pdf-lib, Vitest, Playwright.

---

## Storage

All data lives on your local filesystem as plain JSON:

```
~/.pulse-diagram/
├── projects/
│   ├── my-project/
│   │   ├── project.json
│   │   └── diagrams/
│   │       ├── system-architecture.json
│   │       └── data-flow.json
```

Configurable via `--data-dir` flag or `PULSE_DIAGRAM_DATA_DIR` environment variable. No database. No cloud. Git-trackable.

---

## Privacy

- **Zero data collection** — no analytics, no telemetry, no tracking
- **Localhost only** — servers bind to `127.0.0.1`
- **No outbound requests** — everything runs locally
- **No accounts** — no auth, no login, no cookies
- **Your data stays yours** — JSON files on your filesystem

---

## Roadmap

| Version | Features |
|---------|----------|
| **v1.0** (MVP) | Core rendering, MCP tools, interactive editing, export |
| v1.1 | Mermaid import/export, diagram templates |
| v1.2 | PulseProject extraction (streamable HTTP MCP) |
| v2.0 | Collaborative editing, diagram versioning, community icon packs |

---

## License

[MIT](LICENSE)

---

<p align="center">
  <strong>Describe your architecture. See it rendered. Export it anywhere.</strong>
</p>
