# Team Onboarding Guide

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09

---

## 1. Quick Start

```bash
# Clone and install
git clone <repo-url>
cd pulse-diagram
npm install

# Start development
npm run dev

# Run tests
npm run test
npm run test:e2e
```

---

## 2. Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 20+ | Runtime |
| npm | 10+ | Package management |
| Git | 2.x | Version control |
| Chrome or Firefox | Latest | Browser testing |
| Claude Code (optional) | Latest | AI-assisted development |

---

## 3. Project Structure

```
pulse-diagram/
├── packages/
│   ├── core/                @pulse-diagram/core
│   │   ├── src/
│   │   │   ├── schema/      Types, validation, defaults
│   │   │   ├── layout/      ELK.js integration
│   │   │   ├── export/      SVG, PNG, PDF exporters
│   │   │   ├── palette.ts   Color name → hex mapping
│   │   │   ├── icons.ts     Icon ID → SVG path data
│   │   │   └── thumbnail.ts Preview SVG generator
│   │   └── tests/
│   │
│   ├── mcp/                 @pulse-diagram/mcp
│   │   ├── src/
│   │   │   ├── tools/       MCP tool handlers
│   │   │   ├── store/       Filesystem CRUD
│   │   │   ├── server.ts    MCP server setup
│   │   │   └── bridge.ts    WebSocket broadcaster
│   │   └── tests/
│   │
│   └── ui/                  @pulse-diagram/ui
│       ├── src/
│       │   ├── components/  React components
│       │   ├── hooks/       WebSocket, state hooks
│       │   ├── layout/      ELK → React Flow bridge
│       │   └── theme/       Dark mode palette
│       └── vite.config.ts
│
├── docs/                    Project documentation
├── .claude/                 AI agent scaffolding
├── CLAUDE.md                Agent onboarding guide
└── package.json             Workspace root
```

---

## 4. Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install all workspace dependencies |
| `npm run dev` | Start all packages in dev mode (hot reload) |
| `npm run build` | Build all packages for production |
| `npm run test` | Run Vitest (unit + integration) |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run typecheck` | TypeScript compilation check |
| `npm run lint` | ESLint across all packages |

---

## 5. Key Concepts

### 5.1 DiagramSchema

The JSON contract between AI agent and rendering engine. Contains nodes, edges, and groups. Validated by `@pulse-diagram/core`.

### 5.2 MCP (Model Context Protocol)

The communication protocol between AI coding agents and tools. Pulse Diagram is an MCP server that receives tool calls via stdio.

### 5.3 ELK.js Layout

The layout engine that computes node positions. Takes a DiagramSchema, produces positioned nodes/edges with x, y coordinates.

### 5.4 React Flow

The rendering library. Takes positioned nodes/edges and renders an interactive canvas with pan, zoom, and drag.

### 5.5 Dependency Flow

```
UI → Core ← MCP
```

Core is independent. UI and MCP both import from Core. They never import from each other.

---

## 6. Architecture Decisions

See `docs/03-Architecture.md` for full details. Key decisions:
1. No embedded AI — intelligence via MCP
2. Single Node.js process for all interfaces
3. Plain JSON filesystem storage
4. Dark mode only with named color palette
5. Curated 38 icon set

---

## 7. Testing Approach

- **Core**: 80% coverage with Vitest (validation, layout, export)
- **MCP**: 60% coverage with Vitest (tool handlers, store)
- **UI**: E2E with Playwright (critical paths)
- **Fixtures**: 3 test schemas (RCA Accelerator, PulseHive, Crypto Agent)

---

## 8. Contributing Guidelines

1. Create a feature branch from `main`
2. Write tests for new functionality
3. Ensure all CI checks pass (typecheck, lint, test, build)
4. Submit PR with description of changes
5. One approval required for merge

---

*End of Team Onboarding Guide*
