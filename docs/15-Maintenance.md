# Maintenance & Operations Guide

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09

---

## 1. Maintenance Overview

Pulse Diagram is a local-only npm package with no server infrastructure. Maintenance focuses on:
- Dependency updates
- Bug fixes and releases
- Schema evolution
- PulseProject extraction path

---

## 2. Dependency Management

### 2.1 Update Schedule

| Frequency | Action |
|-----------|--------|
| Weekly | Check `npm audit` for security vulnerabilities |
| Monthly | Update patch versions of all dependencies |
| Quarterly | Evaluate minor/major version updates for key deps |

### 2.2 Critical Dependencies

| Dependency | Update Strategy | Breaking Change Risk |
|-----------|----------------|---------------------|
| ELK.js | Conservative (layout stability) | Medium — layout changes affect output |
| React Flow | Track latest stable | Medium — API changes possible |
| MCP SDK | Track latest | Low — backwards compatible |
| resvg-js | Track latest | Low — stable WASM interface |
| TypeScript | Track latest minor | Low |

### 2.3 Automated Tooling

- **Dependabot**: Automated PRs for security updates
- **npm audit**: Run in CI pipeline
- **TypeScript strict mode**: Catches type-related regressions on dependency updates

---

## 3. Release Process

### 3.1 Versioning (SemVer)

| Version Bump | When |
|-------------|------|
| Patch (1.0.x) | Bug fixes, dependency updates |
| Minor (1.x.0) | New features, backward-compatible changes |
| Major (x.0.0) | Breaking schema changes, API changes |

### 3.2 Release Checklist

1. All tests pass (`npm run test && npm run test:e2e`)
2. TypeScript compiles (`npm run typecheck`)
3. Lint clean (`npm run lint`)
4. Build succeeds (`npm run build`)
5. Version bump (`npm version patch/minor/major`)
6. Changelog updated
7. Git tag pushed (`git push --tags`)
8. GitHub Actions publishes to npm

### 3.3 Hotfix Process

1. Branch from latest release tag
2. Fix the issue
3. Run full test suite
4. Patch release

---

## 4. Schema Evolution

### 4.1 Strategy

DiagramSchema changes must be backward-compatible. Old JSON files must work with new code.

### 4.2 Migration Path

```typescript
function migrateSchema(raw: unknown): DiagramSchema {
  const version = (raw as any).version ?? 1;
  let schema = raw;
  
  if (version < 2) {
    // Apply v1 → v2 migrations
    schema = migrateV1toV2(schema);
  }
  
  return schema as DiagramSchema;
}
```

### 4.3 Rules

1. Never remove required fields — deprecate first
2. New optional fields get default values
3. Enum additions are backward-compatible
4. Enum removals are breaking (major version)

---

## 5. PulseProject Extraction Path

### 5.1 Extraction Plan

| Module | Target | Changes Needed |
|--------|--------|---------------|
| `@pulse-diagram/core` | PulseProject diagram engine | None — zero external deps |
| `@pulse-diagram/mcp` | PulseProject MCP server | stdio → streamable HTTP transport |
| `@pulse-diagram/ui` | Replaced by PulseProject UI | PulseProject has own React app |

### 5.2 Preparation (During MVP)

- Keep Core dependency-free (no UI imports, no MCP imports)
- Keep MCP transport abstracted behind interface
- Keep UI decoupled from server internals (WebSocket only)

### 5.3 Extraction Steps (Post-MVP)

1. Publish `@pulse-diagram/core` as standalone npm package
2. Create MCP transport adapter (stdio ↔ streamable HTTP)
3. Integrate Core into PulseProject's monorepo
4. PulseProject provides its own UI consuming Core's layout API

---

## 6. Monitoring & Alerts

No external monitoring for a local-only tool. Maintenance indicators:

| Indicator | Check | Frequency |
|-----------|-------|-----------|
| npm audit vulnerabilities | `npm audit` in CI | Every PR |
| Dependency freshness | Dependabot PRs | Weekly |
| Test suite health | CI pass rate | Every PR |
| Download trends | npm stats | Monthly |
| GitHub issues backlog | Manual review | Weekly |

---

## 7. Support Channels

| Channel | Purpose |
|---------|---------|
| GitHub Issues | Bug reports, feature requests |
| GitHub Discussions | Q&A, community support |
| README FAQ | Common issues and solutions |

---

## 8. End-of-Life Considerations

If Pulse Diagram is fully absorbed into PulseProject:
1. Final npm release with deprecation notice
2. README points to PulseProject
3. GitHub repo archived (not deleted)
4. Existing users can continue using pinned versions

---

*End of Maintenance Guide*
