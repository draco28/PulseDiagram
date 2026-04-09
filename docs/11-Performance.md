# Performance Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09

---

## 1. Performance Targets

| Metric | Target | Priority |
|--------|--------|----------|
| ELK.js layout (13 nodes, RCA schema) | <100ms | P0 |
| ELK.js layout (50 nodes) | <500ms | P0 |
| React Flow initial render | <200ms | P0 |
| MCP call → browser render | <200ms total | P0 |
| WebSocket message propagation | <10ms | P0 |
| Canvas pan/zoom frame rate | 60fps | P0 |
| SVG export | <1s | P0 |
| PNG export (resvg-js) | <3s | P1 |
| PDF export (pdf-lib) | <2s | P1 |
| Dashboard load (20 projects) | <500ms | P0 |
| UI bundle size (gzipped) | <500KB | P1 |

---

## 2. Layout Engine Performance

### 2.1 ELK.js Characteristics

- **Algorithm**: Layered (Sugiyama-style) — O(V + E) for basic layout
- **Bottleneck**: Crossing minimization in layered algorithm — exponential worst case, but practical for <100 nodes
- **Hierarchy handling**: `INCLUDE_CHILDREN` adds overhead for nested compound nodes

### 2.2 Optimization Strategies

- **Lazy layout**: Only re-compute when schema changes (not on every render)
- **Layout caching**: Cache ELK results keyed by schema hash
- **Web Worker** (post-MVP): Move ELK computation off main thread for large diagrams
- **Incremental layout** (post-MVP): Only re-layout affected subgraph on update

### 2.3 Expected Scaling

| Nodes | Edges | Groups | Expected Layout Time |
|-------|-------|--------|---------------------|
| 13 | 8 | 4 | <50ms |
| 30 | 25 | 6 | <200ms |
| 50 | 40 | 8 | <500ms |
| 100 | 80 | 12 | <2s (acceptable) |
| 200+ | 160+ | 20+ | Degraded (post-MVP optimization) |

---

## 3. Rendering Performance

### 3.1 React Flow Optimization

- **Virtualization**: React Flow virtualizes off-screen nodes automatically
- **Memo**: Custom node/edge components use `React.memo` to prevent unnecessary re-renders
- **Batch updates**: Zustand batch state updates to minimize re-render cycles

### 3.2 Node Rendering Costs

| Shape | SVG Complexity | Render Cost |
|-------|---------------|-------------|
| box | `<rect>` | Low |
| pill | `<rect rx=50%>` | Low |
| circle | `<circle>` | Low |
| diamond | `<polygon>` (4 points) | Low |
| hexagon | `<polygon>` (6 points) | Low |
| cylinder | `<ellipse>` + `<rect>` + `<path>` | Medium |

All shapes are lightweight SVG primitives. No complex path calculations.

### 3.3 Edge Rendering

- Edge routing points computed by ELK.js (not at render time)
- SVG `<path>` with pre-computed `d` attribute
- Arrow markers defined once via SVG `<defs>`, reused via `marker-end`

---

## 4. Export Performance

### 4.1 SVG Export

- Renders in-memory SVG string (no DOM manipulation)
- Self-contained: styles inlined, no external references
- Performance: O(nodes + edges) string concatenation — fast

### 4.2 PNG Export (resvg-js)

- Rust-based SVG rasterizer compiled to WASM
- 2x resolution for retina quality
- Main bottleneck: WASM initialization on first call (~500ms), subsequent calls faster
- Optimization: keep WASM instance warm between exports

### 4.3 PDF Export (pdf-lib)

- Pure JavaScript PDF generation
- SVG paths converted to PDF drawing commands
- Single page, no pagination logic needed

---

## 5. Memory Usage

### 5.1 In-Memory State

| Component | Estimated Memory | Notes |
|-----------|-----------------|-------|
| Diagram schema (50 nodes) | ~50KB | JSON objects in memory |
| ELK layout result | ~30KB | Positioned node/edge coordinates |
| Thumbnail SVGs | ~5KB each | Simplified SVG strings |
| 20 projects, 50 diagrams | ~5MB total | Comfortable for local use |

### 5.2 Browser Memory

| Component | Estimated Memory |
|-----------|-----------------|
| React Flow canvas (50 nodes) | ~20MB |
| Zustand state | ~1MB |
| WebSocket buffer | <100KB |

---

## 6. Bundle Size Budget

| Package | Estimated Size (gzipped) |
|---------|------------------------|
| React + React DOM | ~45KB |
| React Flow (Xyflow) | ~200KB |
| ELK.js | ~150KB |
| Zustand | ~2KB |
| Application code | ~50KB |
| **Total** | **~450KB** |

Within the 500KB budget. ELK.js is the largest dependency — loads lazily if possible.

---

## 7. Measurement Strategy

- **Vitest benchmarks**: Layout speed measured in unit tests
- **Playwright performance**: E2E tests measure MCP-to-render time
- **Console timing**: Debug-mode logs include operation durations
- **Bundle analyzer**: `vite-bundle-visualizer` for tracking bundle size growth

---

*End of Performance Document*
