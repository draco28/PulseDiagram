# Project Plan

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Timeline**: ~16 working days (3.5 weeks)
> **Team**: Solo developer + Claude Code AI assistant
> **Hours/Week**: 30–40+ (full-time)

---

## 1. Phase Overview

| Phase | Sprint | Duration | Focus | Key Deliverable |
|-------|--------|----------|-------|----------------|
| Phase 1 | Sprint 1 | 3 days | Core Engine | `npx pulse-diagram export test.json --format svg` works |
| Phase 2 | Sprint 2 | 3 days | MCP + Storage | Claude Code can create diagrams via MCP |
| Phase 3 | Sprint 3 | 5 days | UI Shell | Full loop: MCP → WebSocket → browser render |
| Phase 4 | Sprint 4 | 3 days | Interactive Editing | Property sidebar, drag, export from UI |
| Phase 5 | Sprint 5 | 2 days | Polish & Release | PNG/PDF export, error handling, npm publish |

---

## 2. Week-by-Week Breakdown

### Week 1 (Days 1–5): Foundation + MCP

**Days 1–3: Sprint 1 — Core Engine**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 1 | Initialize monorepo (npm workspaces, tsconfig, 3 packages). Implement DiagramSchema types. Implement color palette + icon SVG paths. | Monorepo compiles. Types exported from core. |
| Day 2 | Implement schema validation (`validate.ts`). Implement ELK.js layout integration (`elk-layout.ts`). | Validation passes on 3 test schemas. Layout produces positions. |
| Day 3 | Implement SVG export. Implement thumbnail generation. Unit tests for validation + layout + export. | `npx pulse-diagram export test.json --format svg` produces valid SVG. |

**Milestone**: Core package functional. JSON → layout → SVG pipeline works end-to-end.

**Days 4–5: Sprint 2 (start) — MCP Server**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 4 | Implement filesystem store (project + diagram CRUD). Implement slug generation with collision handling. | JSON files created/read/updated on disk. |
| Day 5 | Implement MCP server with first 6 tools (project CRUD + create/get diagram). Implement WebSocket broadcaster. | Claude Code can create a project and diagram via MCP. |

### Week 2 (Days 6–10): MCP Completion + UI Shell

**Day 6: Sprint 2 (finish)**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 6 | Complete remaining 4 MCP tools (update, list, delete, export). Integration tests for full MCP loop. | All 10 MCP tools functional. Tests pass. |

**Milestone**: MCP server complete. Claude Code can fully manage projects and diagrams.

**Days 7–10: Sprint 3 (start) — UI Shell**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 7 | Vite + React + React Flow setup. Zustand store. WebSocket client hook. Dark mode canvas. | Empty canvas renders on localhost:3000. |
| Day 8 | Custom node component (6 shapes, icons, labels). Custom edge component (3 styles, arrows, labels). | Nodes and edges render with correct visuals. |
| Day 9 | Group rendering (nested, colored backgrounds). ELK → React Flow bridge. | 3 test schemas render correctly on canvas. |
| Day 10 | Dashboard view (project cards). Project view (diagram cards with thumbnails). Navigation + breadcrumbs. | Full navigation: Dashboard → Project → Diagram. |

### Week 3 (Days 11–16): UI Completion + Polish

**Day 11: Sprint 3 (finish)**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 11 | WebSocket integration — live diagram updates. Auto-navigate on diagram creation. E2E test: MCP → browser. | Creating diagram via Claude Code shows it in browser instantly. |

**Milestone**: Full loop works. MCP call → WebSocket → browser render.

**Days 12–14: Sprint 4 — Interactive Editing**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 12 | Property sidebar for nodes (all fields editable). WebSocket edit messages. | Node properties editable in browser. |
| Day 13 | Property sidebar for edges + groups. Node drag with position persistence. | All element types editable. Drag works. |
| Day 14 | Re-layout button. Export buttons in toolbar (SVG, PNG, PDF, JSON). | Full toolbar functional. Export from UI works. |

**Milestone**: Complete interactive editing. User can refine Claude Code's diagrams in browser.

**Days 15–16: Sprint 5 — Polish & Release**

| Day | Tasks | Deliverables |
|-----|-------|-------------|
| Day 15 | PNG export (resvg-js). PDF export (pdf-lib). Import diagram tool. | All export formats working. |
| Day 16 | Error handling. CLI help/flags. README with screenshots. npm publish setup. | MVP ready for release. |

**Milestone**: MVP complete. Ready for npm publish and open-source release.

---

## 3. Critical Path

```
Schema Types → Validation → ELK Layout → SVG Export
                                ↓
                        MCP Server + Store
                                ↓
                        WebSocket Bridge
                                ↓
                    React Flow Canvas + Custom Nodes
                                ↓
                        WebSocket Client
                                ↓
                    Property Sidebar + Drag
                                ↓
                    Export Buttons + Polish
```

The critical path runs through core → MCP → WebSocket → UI → editing → export. Each phase depends on the previous one. No parallelization possible given solo developer constraint, but Claude Code AI assistance accelerates each phase significantly.

---

## 4. Resource Allocation

| Resource | Role | Allocation |
|----------|------|-----------|
| Developer (Draco) | Architecture decisions, manual QA, UX review | 100% |
| Claude Code | Code generation, testing, documentation | 100% (concurrent) |
| GitHub Actions | CI (lint, type-check, test) | Automated |

---

## 5. Risk Register

| Risk | Probability | Impact | Mitigation | Owner |
|------|------------|--------|-----------|-------|
| ELK.js nested layout bugs | Medium | High | 3 test schemas from day 1, prototype early | Sprint 1 |
| React Flow compound node issues | Medium | High | Prototype in Sprint 3, day 7 | Sprint 3 |
| MCP stdio + HTTP coexistence | Low | Medium | Independent I/O channels | Sprint 2 |
| Scope creep (features beyond MVP) | Medium | Medium | Strict P0/P1 prioritization, no P2 in MVP | All |
| npm package size too large | Low | Low | Tree-shaking, bundle analysis in Sprint 5 | Sprint 5 |

---

## 6. Quality Gates

| Gate | Sprint | Criteria |
|------|--------|---------|
| Core Ready | Sprint 1 | 3 test schemas validate, layout, and export to SVG |
| MCP Ready | Sprint 2 | Full CRUD via Claude Code MCP tools |
| UI Ready | Sprint 3 | Diagram appears in browser from MCP call |
| Edit Ready | Sprint 4 | Properties editable, changes persist |
| Release Ready | Sprint 5 | All exports work, CI green, README complete |

---

## 7. Dependencies

| Dependency | Version | Risk | Fallback |
|-----------|---------|------|----------|
| ELK.js (elkjs) | Latest | Low — well-maintained Eclipse project | None (core dependency) |
| React Flow (xyflow) | v12+ | Low — actively maintained | None (core dependency) |
| @modelcontextprotocol/sdk | Latest | Low — maintained by Anthropic | None (core dependency) |
| resvg-js | Latest | Low — Rust WASM, stable | sharp as alternative |
| pdf-lib | Latest | Low — pure JS, no native deps | jsPDF as alternative |

---

## 8. Definition of Done (MVP)

- [ ] All 10 MCP tools functional and tested
- [ ] 3 test schemas render correctly (RCA, PulseHive, Crypto Agent)
- [ ] Dashboard → Project → Diagram navigation works
- [ ] Property sidebar editable for nodes, edges, groups
- [ ] SVG, PNG, PDF, JSON export working
- [ ] Real-time WebSocket sync (MCP → browser)
- [ ] GitHub Actions CI passing (tsc, eslint, vitest, playwright)
- [ ] README with usage examples and MCP config
- [ ] Published to npm as `pulse-diagram`

---

*End of Project Plan*
