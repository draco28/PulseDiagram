# Testing Strategy Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Frameworks**: Vitest + Playwright

---

## 1. Testing Philosophy

- **Core is critical**: @pulse-diagram/core handles schema validation, layout, and export — bugs here produce wrong diagrams. Highest coverage target (80%).
- **MCP is integration-heavy**: @pulse-diagram/mcp wires tools to stores. Integration tests matter more than unit tests (60% coverage).
- **UI is E2E-tested**: Interactive canvas tested via Playwright, not component snapshots. Diagram rendering is too dynamic for snapshot testing.

---

## 2. Framework Choices

| Framework | Purpose | Rationale |
|-----------|---------|-----------|
| Vitest | Unit + Integration tests | Vite-native, ESM-first, fast. Shared config with UI build. |
| Playwright | E2E browser tests | Full browser automation. Tests MCP → WebSocket → React Flow render. |
| React Testing Library | Component tests (if needed) | Lightweight, accessible-first. Backup for sidebar/toolbar. |

---

## 3. Test Fixtures

Three validated schemas from the spec serve as primary test fixtures:

| Schema | Tests | Key Patterns |
|--------|-------|-------------|
| RCA Accelerator | Nested groups, edge-to-group, stacking order, mixed shapes, annotations | 4 nested groups, 13 nodes, 8 edges |
| PulseHive Manifold | Bidirectional arrows, parallel edges, external nodes, edge-to-group | 4 groups, 13 nodes, 11 edges |
| Crypto Futures Agent | LR direction, nested groups within groups, mixed directions, cross-group feedback | 5 groups (2 nested), 17 nodes, 19 edges |

These fixtures are used across all test levels: unit, integration, and E2E.

---

## 4. Coverage Targets

| Package | Target | Focus Areas |
|---------|--------|------------|
| @pulse-diagram/core | 80% | Schema validation, ELK.js layout, SVG export |
| @pulse-diagram/mcp | 60% | MCP tool handlers, filesystem store CRUD |
| @pulse-diagram/ui | E2E only | Critical paths via Playwright |

---

## 5. Unit Tests (@pulse-diagram/core)

### 5.1 Schema Validation Tests

```
validate.test.ts
├── Valid schemas
│   ├── accepts RCA Accelerator schema
│   ├── accepts PulseHive schema
│   └── accepts Crypto Agent schema
├── Error cases (schema rejected)
│   ├── rejects duplicate node IDs
│   ├── rejects duplicate group IDs
│   ├── rejects edge referencing nonexistent node
│   ├── rejects edge referencing nonexistent group
│   ├── rejects group parent cycle (A→B→A)
│   ├── rejects missing required fields on nodes
│   ├── rejects missing required fields on edges
│   └── rejects missing required fields on groups
└── Warning cases (schema accepted with warnings)
    ├── warns on node referencing nonexistent group
    ├── warns on parallel edges without explicit IDs
    ├── warns on empty group (no children)
    └── warns on unknown color value
```

### 5.2 Layout Tests

```
elk-layout.test.ts
├── Direction mapping
│   ├── TB maps to DOWN
│   ├── BT maps to UP
│   ├── LR maps to RIGHT
│   └── RL maps to LEFT
├── Layout results
│   ├── all nodes have x, y, width, height
│   ├── no nodes overlap
│   ├── nested groups contain their children
│   ├── group order respected
│   └── edge routes have valid points
└── Test schemas
    ├── RCA Accelerator produces valid layout
    ├── PulseHive produces valid layout
    └── Crypto Agent (LR + mixed directions) produces valid layout
```

### 5.3 Export Tests

```
svg.test.ts
├── SVG is well-formed XML
├── SVG contains all nodes as shape elements
├── SVG contains all edges as path elements
├── SVG contains group backgrounds
├── SVG has dark background (#0D1117)
└── SVG is self-contained (no external references)

png.test.ts
├── PNG output is valid image buffer
├── PNG dimensions are 2x the diagram size
└── PNG has correct color encoding

pdf.test.ts
├── PDF output is valid PDF buffer
├── PDF is single page
└── PDF contains vector graphics
```

---

## 6. Integration Tests (@pulse-diagram/mcp)

### 6.1 Filesystem Store Tests

```
project-store.test.ts
├── create project → JSON file exists on disk
├── list projects → returns created projects
├── delete project → removes directory and all diagrams
├── slug collision → generates unique ID
└── configurable data directory works

diagram-store.test.ts
├── create diagram → JSON file exists on disk
├── read diagram → returns stored schema
├── update diagram → file updated on disk
├── delete diagram → file removed
└── slug collision handling for diagrams
```

### 6.2 MCP Tool Integration Tests

```
mcp-tools.test.ts
├── Full CRUD loop
│   ├── create_project → list_projects → create_diagram → get_diagram_state → update_diagram → get_diagram_state → delete_diagram → delete_project
│   └── verify filesystem state at each step
├── Schema validation integration
│   ├── create_diagram with invalid schema → error response
│   └── create_diagram with warnings → warning in response
└── Export integration
    ├── export_diagram as SVG → file exists
    └── import_diagram from JSON → diagram created
```

---

## 7. E2E Tests (Playwright)

### 7.1 Critical Path: MCP → Browser Render

```
e2e/diagram-creation.spec.ts
├── start pulse-diagram serve
├── simulate MCP create_project call
├── simulate MCP create_diagram call (RCA Accelerator schema)
├── verify browser navigates to diagram canvas
├── verify React Flow renders correct number of nodes
├── verify React Flow renders correct number of edges
└── verify groups are visually nested
```

### 7.2 Property Editing

```
e2e/property-editing.spec.ts
├── select a node on canvas
├── verify property sidebar opens
├── change node label
├── verify node text updates on canvas
├── change node color
├── verify node fill color changes
└── verify get_diagram_state returns updated values
```

### 7.3 Export

```
e2e/export.spec.ts
├── create diagram
├── click Export → SVG
├── verify SVG file downloaded
├── click Export → PNG
├── verify PNG file downloaded
└── verify exported files are non-empty
```

---

## 8. CI Integration (GitHub Actions)

```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run typecheck    # tsc --noEmit
      - run: npm run lint         # eslint
      - run: npm run test         # vitest
      - run: npm run build        # build all packages
      - run: npx playwright install
      - run: npm run test:e2e     # playwright
```

---

## 9. Performance Testing

Not formal benchmark suite for MVP, but measured via Vitest:

| Metric | Test | Target |
|--------|------|--------|
| ELK.js layout (RCA, 13 nodes) | Unit test with timer | <100ms |
| ELK.js layout (50 synthetic nodes) | Unit test with timer | <500ms |
| SVG export | Unit test with timer | <1s |
| Schema validation | Unit test with timer | <10ms |

---

*End of Testing Strategy Document*
