# Product Backlog

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Methodology**: Agile/Scrum with 3-day sprints
> **Story Points**: Fibonacci (1, 2, 3, 5, 8, 13)

---

## Epic Overview

| Epic | Description | Sprint | Total SP |
|------|------------|--------|----------|
| Epic 1: Core Engine | Schema types, validation, ELK.js layout, export | Sprint 1 | 21 |
| Epic 2: MCP Server & Storage | MCP tools, filesystem CRUD, WebSocket bridge | Sprint 2 | 18 |
| Epic 3: UI Shell | React Flow canvas, dashboard, project view, WebSocket client | Sprint 3 | 26 |
| Epic 4: Interactive Editing | Property sidebar, node drag, re-layout, export buttons | Sprint 4 | 18 |
| Epic 5: Polish & Release | PNG/PDF export, import tool, error handling, CLI, README | Sprint 5 | 13 |

---

## Epic 1: Core Engine (Sprint 1)

### S-001: Implement DiagramSchema Types
**Points**: 3 | **Priority**: P0 | **Traces**: FR-010, FR-020–FR-024
- [ ] Define `DiagramSchema`, `Node`, `Edge`, `Group`, `EndpointRef` TypeScript interfaces
- [ ] Define `NodeShape`, `ArrowType`, `PaletteColor`, `IconId` union types
- [ ] Define `PositionedNode`, `PositionedEdge`, `PositionedGroup` layout output types
- **Acceptance**: Types compile, are exported from `@pulse-diagram/core`

### S-002: Implement Schema Validation
**Points**: 5 | **Priority**: P0 | **Traces**: FR-020–FR-024
- [ ] `validate()` returns `{ valid, warnings[], errors[] }`
- [ ] Rejects: duplicate IDs, invalid references, group cycles, missing required fields
- [ ] Warns: nonexistent group refs, parallel edges without IDs, empty groups, unknown colors
- **Acceptance**: All validation rules pass against 3 test schemas + edge case fixtures

### S-003: Implement ELK.js Layout Integration
**Points**: 5 | **Priority**: P0 | **Traces**: FR-030–FR-036
- [ ] Convert DiagramSchema → ELK graph (compound nodes for groups)
- [ ] Map direction (TB/BT/LR/RL) to ELK direction
- [ ] Handle group nesting with `INCLUDE_CHILDREN`
- [ ] Handle group order via layer constraints
- [ ] Extract positioned nodes/edges/groups from ELK result
- **Acceptance**: RCA, PulseHive, and Crypto Agent schemas produce non-overlapping layouts

### S-004: Implement SVG Export
**Points**: 3 | **Priority**: P0 | **Traces**: FR-040
- [ ] DiagramSchema → positioned layout → self-contained SVG string
- [ ] Render 6 node shapes as SVG elements with fills, labels, icons
- [ ] Render edges with styles, arrow markers, labels
- [ ] Render groups with backgrounds, borders, labels
- **Acceptance**: SVG opens correctly in browser, displays dark-mode diagram

### S-005: Implement Color Palette and Icon Paths
**Points**: 2 | **Priority**: P0 | **Traces**: FR-063
- [ ] 9 named colors → hex mappings (node fills, group bg, group borders)
- [ ] 38 icon IDs → SVG path data (sourced from Lucide at build time)
- **Acceptance**: All colors and icons render correctly in SVG export

### S-006: Implement Thumbnail Generation
**Points**: 3 | **Priority**: P1 | **Traces**: FR-017
- [ ] Generate 300x200 simplified SVG (colored shapes, no labels/icons)
- [ ] Run layout at reduced scale
- **Acceptance**: Thumbnails are visually recognizable representations of diagrams

---

## Epic 2: MCP Server & Storage (Sprint 2)

### S-010: Implement Filesystem Store
**Points**: 5 | **Priority**: P0 | **Traces**: FR-001–FR-005
- [ ] ProjectStore: create, list, delete with JSON persistence
- [ ] DiagramStore: create, read, update, delete with JSON persistence
- [ ] Slugification for IDs with collision handling
- [ ] Configurable data directory (CLI flag, env var, default `~/.pulse-diagram/`)
- **Acceptance**: CRUD operations create/read/modify correct JSON files

### S-011: Implement MCP Server with 10 Tools
**Points**: 8 | **Priority**: P0 | **Traces**: FR-001–FR-016, FR-040–FR-044
- [ ] Register all 10 tools with `@modelcontextprotocol/sdk`
- [ ] Stdio transport for Claude Code integration
- [ ] Tool handlers delegate to store + core modules
- [ ] Schema validation on `create_diagram`
- [ ] Operation processing on `update_diagram`
- **Acceptance**: Claude Code can create project, create diagram, read state, export

### S-012: Implement WebSocket Bridge
**Points**: 3 | **Priority**: P0 | **Traces**: FR-050–FR-054
- [ ] Broadcast events on all MCP mutations
- [ ] Accept client messages for UI edits
- [ ] Typed message protocol (WSMessage, WSClientMessage)
- **Acceptance**: WebSocket messages sent on create/update/delete; client messages processed

### S-013: Integration Test — MCP Full Loop
**Points**: 2 | **Priority**: P0 | **Traces**: FR-010, FR-012, FR-014
- [ ] Test: create_project → create_diagram → get_diagram_state → update_diagram
- [ ] Verify JSON files on disk match expected state
- **Acceptance**: Full MCP CRUD loop works end-to-end

---

## Epic 3: UI Shell (Sprint 3)

### S-020: Vite + React + React Flow Setup
**Points**: 3 | **Priority**: P0 | **Traces**: FR-062
- [ ] Vite config with React, TypeScript strict mode
- [ ] React Flow dependency, dark mode canvas (`#0D1117`)
- [ ] Zustand store with diagram, UI, and WebSocket slices
- **Acceptance**: Empty React Flow canvas renders on localhost:3000

### S-021: Dashboard View
**Points**: 5 | **Priority**: P0 | **Traces**: FR-060
- [ ] Project cards grid (name, description, diagram count, last updated)
- [ ] Create project modal
- [ ] Delete project with confirmation
- [ ] Empty state hint
- **Acceptance**: Dashboard shows projects, links to project views

### S-022: Project View
**Points**: 3 | **Priority**: P0 | **Traces**: FR-061
- [ ] Diagram cards grid with SVG thumbnails
- [ ] Click card → navigate to diagram canvas
- [ ] Back arrow → dashboard
- **Acceptance**: Diagram cards display, navigation works

### S-023: Custom Node Rendering
**Points**: 5 | **Priority**: P0 | **Traces**: FR-063
- [ ] CustomNode component with 6 shape variants
- [ ] Icon rendering (16x16 SVG)
- [ ] Label, sublabel, annotations rendering
- [ ] Color fills from palette
- **Acceptance**: All 6 shapes render correctly with icons and text

### S-024: Custom Edge Rendering
**Points**: 3 | **Priority**: P0 | **Traces**: FR-064
- [ ] 3 line styles (solid, dashed, dotted)
- [ ] Arrow head and tail variants (arrow, diamond, circle, none)
- [ ] Edge labels with semi-transparent background
- **Acceptance**: All edge styles render correctly

### S-025: Group Rendering
**Points**: 3 | **Priority**: P0 | **Traces**: FR-065
- [ ] Colored background rectangles with borders
- [ ] Group labels at top-left
- [ ] Nested groups via React Flow parentNode
- **Acceptance**: Nested groups render with correct containment

### S-026: WebSocket Client Integration
**Points**: 2 | **Priority**: P0 | **Traces**: FR-050, FR-054
- [ ] `useWebSocket` hook connects to server
- [ ] Zustand store updates on WebSocket messages
- [ ] Auto-navigate on `navigate` events
- **Acceptance**: Creating diagram via MCP shows it in browser instantly

### S-027: ELK → React Flow Bridge
**Points**: 2 | **Priority**: P0 | **Traces**: FR-030
- [ ] Convert PositionedNode/Edge/Group → React Flow nodes/edges
- [ ] Map group containment to parentNode relationships
- **Acceptance**: ELK layout output renders correctly in React Flow

---

## Epic 4: Interactive Editing (Sprint 4)

### S-030: Property Sidebar — Nodes
**Points**: 5 | **Priority**: P0 | **Traces**: FR-066
- [ ] Label, sublabel text inputs
- [ ] Shape dropdown, icon dropdown
- [ ] Color swatches, group dropdown
- [ ] Annotations editable list
- [ ] Changes sent via WebSocket, persist to server
- **Acceptance**: All node properties editable, changes persist

### S-031: Property Sidebar — Edges and Groups
**Points**: 3 | **Priority**: P0 | **Traces**: FR-066
- [ ] Edge: label, style, arrow head/tail, color
- [ ] Group: label, color, style, direction, order
- **Acceptance**: All edge/group properties editable

### S-032: Node Drag with Position Persistence
**Points**: 3 | **Priority**: P0 | **Traces**: FR-062
- [ ] React Flow drag handler sends `node_moved` via WebSocket
- [ ] Server updates node position in state + filesystem
- **Acceptance**: Dragged node stays in position after page refresh

### S-033: Re-Layout Button
**Points**: 2 | **Priority**: P1 | **Traces**: FR-011
- [ ] Toolbar button triggers `relayout` WebSocket message
- [ ] Server re-runs ELK.js, broadcasts updated positions
- **Acceptance**: Positions reset to ELK-computed layout

### S-034: Export Buttons in Toolbar
**Points**: 5 | **Priority**: P0 | **Traces**: FR-040–FR-043
- [ ] Export dropdown (SVG, PNG, PDF, JSON)
- [ ] Browser triggers download via server response
- **Acceptance**: All 4 formats downloadable from toolbar

---

## Epic 5: Polish & Release (Sprint 5)

### S-040: PNG Export via resvg-js
**Points**: 3 | **Priority**: P0 | **Traces**: FR-041
- [ ] SVG → PNG at 2x resolution
- **Acceptance**: PNG is retina-quality, correct colors

### S-041: PDF Export via pdf-lib
**Points**: 3 | **Priority**: P0 | **Traces**: FR-042
- [ ] SVG → single-page vector PDF
- **Acceptance**: PDF opens correctly, vector graphics preserved

### S-042: Import Diagram Tool
**Points**: 2 | **Priority**: P1 | **Traces**: FR-044
- [ ] `import_diagram` MCP tool reads JSON file, validates, creates diagram
- **Acceptance**: Previously exported JSON re-imports correctly

### S-043: Error Handling & Edge Cases
**Points**: 3 | **Priority**: P0
- [ ] Graceful handling of WebSocket disconnect/reconnect
- [ ] Filesystem permission errors surfaced clearly
- [ ] Schema validation errors shown in MCP response

### S-044: CLI Documentation & README
**Points**: 2 | **Priority**: P0
- [ ] CLI help text (`--help`, `--port`, `--data-dir`)
- [ ] README with usage examples, screenshots, MCP config

---

## Backlog Summary

| Sprint | Stories | Total SP | Duration |
|--------|---------|----------|----------|
| Sprint 1 | S-001 to S-006 | 21 | 3 days |
| Sprint 2 | S-010 to S-013 | 18 | 3 days |
| Sprint 3 | S-020 to S-027 | 26 | 5 days |
| Sprint 4 | S-030 to S-034 | 18 | 3 days |
| Sprint 5 | S-040 to S-044 | 13 | 2 days |
| **Total** | **28 stories** | **96 SP** | **16 days** |

---

*End of Backlog*
