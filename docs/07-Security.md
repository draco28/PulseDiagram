# Security Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Security Model**: Local-only trust model

---

## 1. Security Overview

Pulse Diagram is a **local-only developer tool** with a minimal security surface. It runs entirely on `localhost` with no authentication, no cloud services, no external API calls, and no data collection. The security model is based on local trust: if you can run the process, you have full access.

---

## 2. Threat Model

### 2.1 What We Protect Against

| Threat | Mitigation |
|--------|-----------|
| Malformed JSON input causing crashes | Zod schema validation on all input |
| Directory traversal via crafted IDs | All IDs slugified, path components sanitized |
| Cross-site scripting (XSS) | React escapes output by default; no raw HTML injection |
| Network exposure | HTTP/WS servers bind to `127.0.0.1` only |
| Arbitrary file read/write | Filesystem operations confined to data directory |

### 2.2 What We Don't Protect Against (By Design)

| Non-Threat | Rationale |
|-----------|-----------|
| Unauthorized access | Local-only tool; OS-level access control sufficient |
| Data encryption at rest | JSON files on local disk; user's responsibility |
| Authentication/authorization | No user accounts; single implicit user |
| Network eavesdropping | localhost traffic only; no network exposure |
| CSRF attacks | No authentication to forge |
| SQL injection | No SQL; no database |

---

## 3. Input Validation

### 3.1 Schema Validation (Zod)

All DiagramSchema input validated before processing:
- Type checking (string, number, enum constraints)
- Required field validation
- Enum value validation (shapes, colors, icons, directions)
- Structural validation (no cycles in group parentage, no dangling references)

### 3.2 Filesystem Path Sanitization

```typescript
function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
```

All project and diagram IDs are slugified, preventing:
- Directory traversal (`../` sequences)
- Path injection
- Special filesystem characters

### 3.3 WebSocket Message Validation

All incoming WebSocket messages parsed and validated against typed message schemas before processing. Unknown message types are silently dropped.

### 3.4 MCP Tool Input Validation

MCP SDK validates tool inputs against `inputSchema` automatically. Additional application-level validation in tool handlers.

---

## 4. Network Security

### 4.1 Localhost Binding

```typescript
app.listen(port, '127.0.0.1', () => { ... });
```

HTTP and WebSocket servers bind exclusively to `127.0.0.1`. Not accessible from other machines on the network.

### 4.2 Content Security Policy

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:*
```

### 4.3 No Outbound Network Requests

The application makes zero outbound network requests at runtime. All dependencies (ELK.js, resvg-js, etc.) run locally as bundled JavaScript/WASM.

---

## 5. Data Privacy

- **Zero data collection**: No analytics, telemetry, or tracking
- **No cookies**: No session state beyond in-memory process state
- **No local storage abuse**: No browser storage beyond application needs
- **User data ownership**: All diagram data in `~/.pulse-diagram/` is fully user-controlled
- **No outbound requests**: Data never leaves the user's machine

---

## 6. Dependency Security

### 6.1 Supply Chain Risk

| Dependency | Risk Level | Mitigation |
|-----------|-----------|-----------|
| ELK.js | Low | Eclipse Foundation project, well-maintained |
| React Flow | Low | Actively maintained, large user base |
| MCP SDK | Low | Maintained by Anthropic |
| resvg-js | Low | Rust WASM, minimal attack surface |
| pdf-lib | Low | Pure JavaScript, no native deps |
| Express | Low | Industry standard, well-audited |

### 6.2 Automated Checks

- `npm audit` in CI pipeline
- Dependabot alerts on GitHub
- Pin major versions in package.json

---

## 7. XSS Prevention

React's default rendering behavior escapes all content automatically. Diagram content (labels, sublabels, annotations) is rendered through React Flow's component system, which uses React's safe JSX rendering — never injecting raw HTML strings. This eliminates XSS risk from user-provided or agent-provided diagram content.

---

## 8. Secrets Management

- **No application secrets**: Zero API keys, database credentials, or JWT secrets
- **CI secret**: Only `NPM_TOKEN` for GitHub Actions npm publish
- **Rotation**: Rotate NPM_TOKEN on compromise

---

## 9. Open-Source Security

- MIT license with standard disclaimers
- Security policy in SECURITY.md for responsible disclosure
- No sensitive data in repository (diagram content is user-generated)

---

*End of Security Document*
