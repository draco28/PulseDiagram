# Product Requirements Document (PRD)

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Author**: Draco + Claude (collaborative design)
> **Status**: Ready for Implementation

---

## 1. Product Vision

Pulse Diagram is a local-only developer tool that renders professional architecture diagrams from structured JSON schemas. Intelligence comes from the user's own AI coding agent (Claude Code, Cursor, etc.) via the Model Context Protocol (MCP) — the app itself contains no embedded AI and incurs no API costs.

**Vision Statement**: Every developer using an AI coding agent should be able to generate, iterate on, and export professional architecture diagrams without ever leaving their terminal workflow.

---

## 2. Problem Statement

Developers who use AI coding agents face a persistent diagramming gap:

| Pain Point | Impact |
|-----------|--------|
| Context-switching to GUI tools (draw.io, Lucidchart) breaks flow | Lost productivity, friction in documentation |
| Mermaid/PlantUML syntax is tedious and produces mediocre output | Diagrams look unprofessional in docs and presentations |
| Manually maintained diagrams drift from actual architecture | Stale documentation, miscommunication |
| No way to leverage AI agents for visual diagram generation | The agent can write code but can't draw |

**Root Cause**: No diagramming tool is designed for the MCP ecosystem. AI agents can generate structured data but have no rendering target for architecture diagrams.

---

## 3. User Personas

### 3.1 Primary: The AI-Augmented Developer

- **Demographics**: Ages 22–45, technically proficient
- **Behaviors**: Heavy terminal/CLI users, daily AI coding assistant usage
- **Tools**: Claude Code, VS Code, Git, npm
- **Needs**: Architecture diagrams for READMEs, docs, presentations, team communication
- **Frustrations**: GUI tools break flow; text-based tools produce ugly output

### 3.2 Secondary: The Open-Source Contributor

- **Demographics**: Developers who discover the tool via npm/GitHub
- **Behaviors**: Evaluates tools quickly, contributes fixes/features
- **Needs**: Clear documentation, easy `npx` setup, extensible architecture

---

## 4. Core Features (MVP)

### P0 — Must Have

| Feature | Description | Success Criteria |
|---------|------------|-----------------|
| F-001: MCP Diagram Generation | AI agent generates JSON schema via MCP stdio; diagram renders in browser | Diagram appears in browser <2s after MCP call |
| F-002: Deterministic Auto-Layout | ELK.js computes node positions with nested group support | 3 test schemas render correctly with non-overlapping nodes |
| F-003: Interactive Canvas | React Flow pan/zoom/drag with dark-mode rendering | 60fps pan/zoom on 50-node diagrams |
| F-004: Property Sidebar | Edit node/edge/group properties (label, color, shape, icon) in browser | Changes persist to JSON and reflect in MCP state |
| F-005: Multi-Format Export | SVG, PNG, PDF, JSON export | Exported files are valid and presentation-ready |
| F-006: Project Organization | Multiple projects, multiple diagrams per project, filesystem storage | CRUD operations via MCP tools work correctly |
| F-007: Real-Time WebSocket Sync | MCP mutations broadcast to browser instantly | <100ms from MCP call to browser render |
| F-008: Custom Node Shapes | 6 shapes (box, cylinder, diamond, hexagon, pill, circle) with 38 curated icons | All shapes render correctly with icons and labels |

### P1 — Should Have

| Feature | Description |
|---------|------------|
| F-009: Thumbnail Generation | Auto-generated 300x200 SVG previews for dashboard cards |
| F-010: Diagram Import | Import previously exported JSON files into projects |
| F-011: Re-Layout Button | Re-run ELK.js to reset manual position overrides |

---

## 5. User Stories (MVP)

| ID | Story | Priority | Feature |
|----|-------|----------|---------|
| US-001 | As a developer, I want to describe my architecture to Claude Code and see a rendered diagram in my browser within seconds | P0 | F-001, F-002 |
| US-002 | As a developer, I want to organize diagrams by project | P0 | F-006 |
| US-003 | As a developer, I want to incrementally update a diagram via Claude Code | P0 | F-001 |
| US-004 | As a developer, I want to manually adjust node properties in the browser | P0 | F-004 |
| US-005 | As a developer, I want to export diagrams as SVG/PNG for documentation | P0 | F-005 |
| US-006 | As a developer, I want nested group hierarchies for layered architectures | P0 | F-002, F-008 |
| US-007 | As a developer, I want diagram JSON stored on my filesystem for git tracking | P0 | F-006 |
| US-008 | As a developer, I want a dark-mode UI that looks professional in screenshots | P0 | F-003 |
| US-009 | As a developer, I want to re-run auto-layout after manual edits | P1 | F-011 |
| US-010 | As a developer, I want to import exported JSON diagrams | P1 | F-010 |

---

## 6. Success Metrics (KPIs)

| Metric | Target | Measurement |
|--------|--------|-------------|
| Time to first diagram | <30 seconds from `npx pulse-diagram serve` | Manual testing |
| npm weekly downloads (month 3) | 100+ | npm stats |
| npm weekly downloads (month 6) | 500+ | npm stats |
| GitHub stars (month 3) | 200+ | GitHub |
| ELK.js layout speed (50 nodes) | <500ms | Vitest benchmark |
| MCP-to-render latency | <200ms | E2E test |
| Export quality | SVG/PNG used directly in docs without edits | User feedback |

---

## 7. Out of Scope (MVP)

Explicitly excluded to maintain focus:

1. Collaborative multi-user editing
2. Cloud hosting or SaaS deployment
3. Authentication or user accounts
4. Embedded AI (no API keys, no LLM calls in app)
5. Template library or pre-built diagram starters
6. Mermaid import/export
7. Mobile support
8. Undo/redo history
9. Diagram versioning/diffing
10. Streamable HTTP MCP transport

---

## 8. Technical Constraints

- **Local-only**: No cloud services, no databases, no auth
- **Single process**: One Node.js process serves MCP stdio, HTTP, and WebSocket
- **One-way dependencies**: UI → Core ← MCP (Core has zero UI deps)
- **Dark mode only**: Named color palette, no arbitrary hex values
- **Curated icon set**: 38 architecture icons mapped from Lucide
- **Filesystem storage**: Plain JSON files at `~/.pulse-diagram/`

---

## 9. Post-MVP Roadmap

| Phase | Features | Timeline |
|-------|----------|----------|
| v1.1 | Mermaid import/export, diagram templates | MVP + 2 months |
| v1.2 | PulseProject extraction (streamable HTTP MCP) | MVP + 4 months |
| v2.0 | Collaborative editing, diagram versioning, community icon packs | MVP + 6 months |

---

## 10. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| ELK.js nested group layout issues | Medium | High | 3 test schemas validated from day 1 |
| React Flow compound node limitations | Medium | High | Prototype in Phase 3 before full UI build |
| MCP stdio + HTTP coexistence | Low | Medium | Express and stdin/stdout are independent I/O |
| Low adoption / npm downloads | Medium | Medium | Demo video, community announcements, good README |

---

*End of PRD*
