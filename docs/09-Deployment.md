# Deployment & Distribution Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Distribution**: npm package (open-source, MIT)

---

## 1. Distribution Model

Pulse Diagram is a **local-only npm package**. There is no server to deploy. Users install and run it locally:

```bash
# Run directly (recommended)
npx pulse-diagram serve

# Or install globally
npm install -g pulse-diagram
pulse-diagram serve

# With options
pulse-diagram serve --port 3000 --data-dir ~/my-diagrams
```

---

## 2. Package Structure

Published to npm as `pulse-diagram` (single package containing all three workspace packages bundled):

```
pulse-diagram/
├── dist/
│   ├── core/         # Compiled @pulse-diagram/core
│   ├── mcp/          # Compiled @pulse-diagram/mcp
│   └── ui/           # Vite-built React SPA
├── bin/
│   └── pulse-diagram # CLI entry point
├── package.json
└── README.md
```

---

## 3. CLI Interface

```
Usage: pulse-diagram <command> [options]

Commands:
  serve              Start the diagram server (HTTP + WS + MCP stdio)
  export <file>      Export a JSON diagram to SVG/PNG/PDF

Options:
  --port <number>    HTTP/WS port (default: 3000)
  --data-dir <path>  Data directory (default: ~/.pulse-diagram)
  --no-open          Don't auto-open browser
  --help             Show help
  --version          Show version
```

---

## 4. MCP Registration

Users add to their Claude Code MCP configuration:

```json
// .mcp.json (project-level) or ~/.claude/mcp.json (global)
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

## 5. Build Pipeline

### 5.1 Local Build

```bash
npm install          # Install all workspace dependencies
npm run build        # Build all 3 packages
npm run dev          # Development mode with hot reload
```

### 5.2 CI/CD (GitHub Actions)

**On every PR/push**:
1. TypeScript compilation (`tsc --noEmit`)
2. ESLint
3. Vitest (unit + integration)
4. Build all packages
5. Playwright E2E tests

**On git tag** (v*):
1. All CI checks pass
2. `npm publish` with NPM_TOKEN

### 5.3 Release Process

```bash
# 1. Version bump (updates all 3 workspace packages)
npm version patch    # or minor/major

# 2. Git tag
git tag v1.0.1
git push --tags

# 3. GitHub Actions auto-publishes to npm
```

---

## 6. Environment Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PULSE_DIAGRAM_DATA_DIR` | `~/.pulse-diagram` | Data storage directory |
| `PORT` | `3000` | HTTP/WebSocket server port |
| `NODE_ENV` | `production` | Affects logging verbosity |

No other environment variables. No secrets. No API keys.

---

## 7. System Requirements

| Requirement | Minimum |
|-------------|---------|
| Node.js | 20+ |
| npm | 10+ |
| OS | macOS, Linux, Windows |
| Browser | Chrome or Firefox (desktop) |
| Disk space | ~50MB (package) + user data |

---

## 8. Rollback Strategy

Since this is an npm package (not a server), rollback is simple:
- **npm unpublish** within 72 hours of problematic publish
- **Patch release** reverting the change
- **Users pin versions** in their MCP config: `["pulse-diagram@1.0.0", "serve"]`

---

*End of Deployment Document*
