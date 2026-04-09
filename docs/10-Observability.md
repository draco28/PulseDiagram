# Observability Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Approach**: Console-based structured logging (local-only)

---

## 1. Overview

As a local-only developer tool, Pulse Diagram uses lightweight console-based observability. No external monitoring services, no telemetry, no metrics dashboards. All diagnostic information is available in the terminal and browser console.

---

## 2. Server-Side Logging

### 2.1 Log Levels

| Level | Usage | Example |
|-------|-------|---------|
| `info` | Normal operations | "MCP: create_diagram called for project rca-accelerator" |
| `warn` | Non-critical issues | "Schema warning: node 'x' references nonexistent group" |
| `error` | Failures | "Filesystem error: cannot write to ~/.pulse-diagram/" |
| `debug` | Development only | "ELK layout completed in 45ms for 13 nodes" |

### 2.2 Structured Log Format

```
[2026-04-10T10:30:00Z] [INFO] [mcp] create_diagram { projectId: "rca", nodeCount: 13, edgeCount: 8, layoutMs: 45 }
[2026-04-10T10:30:00Z] [INFO] [ws] broadcast diagram_created { diagramId: "high-level-arch" }
[2026-04-10T10:30:01Z] [INFO] [http] GET /api/diagrams/high-level-arch 200 12ms
```

### 2.3 Logged Events

| Component | Events Logged |
|-----------|--------------|
| MCP Server | Tool calls (name, projectId, duration), validation errors |
| WebSocket | Client connect/disconnect, message types, broadcast events |
| HTTP | Request method, path, status code, duration |
| Layout | ELK.js computation time, node count |
| Export | Format, file size, generation time |
| Store | File read/write operations, errors |

---

## 3. Client-Side Diagnostics

### 3.1 Browser Console

- WebSocket connection state changes
- Received message types and payload sizes
- React Flow render timing
- Property sidebar edit events

### 3.2 WebSocket Health

Browser displays connection indicator:
- Green: Connected
- Yellow: Reconnecting
- Red: Disconnected

Auto-reconnect with exponential backoff (1s, 2s, 4s, 8s, max 30s).

---

## 4. Performance Metrics (Logged)

| Metric | Where Measured | Target |
|--------|---------------|--------|
| ELK.js layout duration | Server, per layout call | <500ms (50 nodes) |
| MCP tool handler duration | Server, per tool call | <200ms |
| WebSocket broadcast time | Server | <10ms |
| SVG export time | Server | <1s |
| PNG export time | Server | <3s |

These are logged to console in development mode. No external metrics system.

---

## 5. Error Handling

### 5.1 Server Errors

- Schema validation errors: returned to MCP client with details
- Filesystem errors: logged + returned to MCP client
- WebSocket errors: logged server-side, silently dropped client-side

### 5.2 Client Errors

- React error boundaries catch rendering failures
- WebSocket disconnect triggers reconnect
- Failed property edits show inline error in sidebar

---

## 6. Health Check

```
GET /api/health → { status: "ok", uptime: 3600, projects: 5, diagrams: 12 }
```

Simple health endpoint for debugging. Not monitored externally.

---

## 7. Future Observability (Post-MVP)

- Optional telemetry (opt-in only): npm download analytics, feature usage
- Performance profiling mode: detailed timing for ELK.js layout steps
- Diagram complexity report: node/edge counts, nesting depth, layout warnings

---

*End of Observability Document*
