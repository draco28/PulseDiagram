# Data Model Document

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Storage**: Plain JSON files (no database)

---

## 1. Overview

Pulse Diagram uses a filesystem-based data model with no database. All data is stored as plain JSON files under `~/.pulse-diagram/` (configurable). The Node.js process maintains an in-memory cache that is synchronized with the filesystem via write-through persistence.

---

## 2. Entity Relationship Diagram

```
┌─────────────┐ 1    N ┌─────────────────┐
│   Project    │───────►│   DiagramFile   │
│              │        │                 │
│  id          │        │  id             │
│  name        │        │  projectId ─────┘
│  description │        │  title          │
│  createdAt   │        │  description    │
│  updatedAt   │        │  schema ────────┐
└─────────────┘        │  thumbnail      │ 1:1 (embedded)
                       │  createdAt      │
                       │  updatedAt      │ ┌──────────────────┐
                       └─────────────────┘ │  DiagramSchema   │
                                           │                  │
                                           │  id              │
                                           │  title           │
                                           │  description     │
                                           │  direction       │
                                           │  nodes[] ────────┤
                                           │  edges[] ────────┤
                                           │  groups[] ───────┤
                                           └──────────────────┘
                                                   │
                        ┌──────────────────────────┼──────────────┐
                        ▼                          ▼              ▼
                ┌──────────────┐          ┌──────────────┐ ┌──────────────┐
                │    Node      │          │    Edge      │ │    Group     │
                │              │          │              │ │              │
                │  id          │          │  id (auto)   │ │  id          │
                │  label       │          │  from ───────┤ │  label       │
                │  group? ─────┤─────┐    │  to ─────────┤ │  parent? ────┤──┐
                │  shape       │     │    │  label       │ │  order       │  │
                │  icon?       │     │    │  style       │ │  color?      │  │
                │  color?      │     │    │  arrowHead   │ │  style       │  │
                │  sublabel?   │     │    │  arrowTail?  │ │  direction?  │  │
                │  annotations?│     │    │  color?      │ └──────────────┘  │
                │  width?      │     │    │  weight?     │       ▲           │
                │  height?     │     │    └──────────────┘       │           │
                └──────────────┘     │                           └───────────┘
                                     │    ┌──────────────┐     self-referential
                                     └───►│ EndpointRef  │     (parent group)
                                          │              │
                                          │  type: "node"│
                                          │    | "group" │
                                          │  id          │
                                          └──────────────┘
```

---

## 3. Core Types

### 3.1 Project

```typescript
interface Project {
  id: string;           // URL-safe slug from name, e.g. "rca-accelerator"
  name: string;         // Display name, e.g. "RCA Accelerator"
  description?: string;
  createdAt: string;    // ISO 8601
  updatedAt: string;    // ISO 8601
}
```

### 3.2 DiagramFile

```typescript
interface DiagramFile {
  id: string;           // Slug from title, e.g. "high-level-arch"
  projectId: string;    // FK to Project.id
  title: string;
  description?: string;
  schema: DiagramSchema;
  thumbnail?: string;   // Auto-generated SVG string (300x200)
  createdAt: string;
  updatedAt: string;
}
```

### 3.3 DiagramSchema

```typescript
interface DiagramSchema {
  id: string;
  title: string;
  description?: string;
  direction: "TB" | "BT" | "LR" | "RL";
  nodes: Node[];
  edges: Edge[];
  groups: Group[];
}
```

### 3.4 Node

```typescript
interface Node {
  id: string;
  label: string;
  group?: string;           // Group.id for containment
  shape: "box" | "cylinder" | "diamond" | "hexagon" | "pill" | "circle";
  icon?: IconId;            // One of 38 curated icon names
  color?: PaletteColor;     // One of 9 named colors
  sublabel?: string;
  annotations?: string[];   // Bullet points inside node
  width?: number;           // Optional size hint
  height?: number;
}
```

### 3.5 Edge

```typescript
interface Edge {
  id?: string;              // Auto-generated as "{from.id}->{to.id}" if omitted
  from: EndpointRef;
  to: EndpointRef;
  label?: string;
  style: "solid" | "dashed" | "dotted";
  arrowHead: "arrow" | "diamond" | "circle" | "none";
  arrowTail?: "arrow" | "diamond" | "circle" | "none";
  color?: "red" | "blue" | "green" | "gray" | "orange" | "yellow";
  weight?: number;          // Higher = shorter/more direct path
}

type EndpointRef =
  | { type: "node"; id: string }
  | { type: "group"; id: string };
```

### 3.6 Group

```typescript
interface Group {
  id: string;
  label: string;
  parent?: string;          // Parent Group.id for nesting
  order: number;            // Stacking order within parent
  color?: PaletteColor;
  style: "solid" | "dashed" | "dotted";
  direction?: "TB" | "BT" | "LR" | "RL";  // Override for children
}
```

### 3.7 Enumerated Types

```typescript
type PaletteColor = "red" | "blue" | "green" | "purple" | "orange" | "yellow" | "gray" | "cyan" | "pink";
type NodeShape = "box" | "cylinder" | "diamond" | "hexagon" | "pill" | "circle";
type ArrowType = "arrow" | "diamond" | "circle" | "none";
type IconId = "server" | "database" | "queue" | "cache" | "container" | "cloud" | "gateway" | "storage"
  | "api" | "webhook" | "connector" | "stream"
  | "agent" | "brain" | "model" | "prompt"
  | "graph" | "table" | "document" | "search" | "chart"
  | "lock" | "key" | "config" | "shield"
  | "cpu" | "timer" | "trigger" | "workflow" | "filter"
  | "user" | "dashboard" | "terminal" | "mobile" | "notification"
  | "folder" | "link" | "flag" | "tool";
```

---

## 4. Filesystem Layout

```
~/.pulse-diagram/                           # Root data directory (configurable)
├── projects/
│   ├── rca-accelerator/
│   │   ├── project.json                    # Project metadata
│   │   └── diagrams/
│   │       ├── high-level-arch.json        # DiagramFile (schema + metadata)
│   │       └── five-layer-arch.json
│   ├── pulsehive/
│   │   ├── project.json
│   │   └── diagrams/
│   │       └── manifold-overview.json
│   └── crypto-trading-agent/
│       ├── project.json
│       └── diagrams/
│           └── system-architecture.json
```

### 4.1 File Format: project.json

```json
{
  "id": "rca-accelerator",
  "name": "RCA Accelerator",
  "description": "Root cause analysis platform",
  "createdAt": "2026-04-10T10:00:00Z",
  "updatedAt": "2026-04-10T10:30:00Z"
}
```

### 4.2 File Format: diagram.json

```json
{
  "id": "high-level-arch",
  "projectId": "rca-accelerator",
  "title": "High-Level Architecture",
  "schema": { ... DiagramSchema ... },
  "thumbnail": "<svg ...>...</svg>",
  "createdAt": "2026-04-10T10:05:00Z",
  "updatedAt": "2026-04-10T10:35:00Z"
}
```

---

## 5. Persistence Strategy

### 5.1 Write-Through Cache

```
In-Memory State ◄──── read on startup ────► Filesystem
       │                                         ▲
       │         write on every mutation          │
       └──────────────────────────────────────────┘
```

- **Startup**: All JSON files loaded into memory
- **Read**: Always from memory (fast)
- **Write**: Memory + filesystem updated atomically on every mutation
- **No WAL/journal**: JSON file writes are atomic at OS level for small files

### 5.2 ID Generation

- **Projects**: `slugify(name)` → e.g. "RCA Accelerator" → "rca-accelerator"
- **Diagrams**: `slugify(title)` → with numeric suffix on collision (e.g. "arch-2")
- **Edges**: Auto-generated as `"{from.id}->{to.id}"` if not provided; numeric suffix for parallel edges

### 5.3 Schema Evolution

No database migrations. Schema versioning via a version field (added post-MVP). Migration functions transform old JSON on read:

```typescript
function migrateSchema(raw: unknown): DiagramSchema {
  // Future: check version, apply transforms
  return raw as DiagramSchema;
}
```

---

## 6. Color System

### 6.1 Three-Tier Contrast

| Layer | Purpose | Example (blue) |
|-------|---------|----------------|
| Canvas background | Base | `#0D1117` |
| Group background | Subtle tint | `#1F2D2B` |
| Node fill | Vibrant | `#4ECDC4` |

### 6.2 Named Color Map

| Name | Node Fill | Group BG | Group Border |
|------|-----------|----------|-------------|
| red | `#FF6B6B` | `#2D1F1F` | `#FF6B6B80` |
| blue | `#4ECDC4` | `#1F2D2B` | `#4ECDC480` |
| green | `#95E77E` | `#1F2D1F` | `#95E77E80` |
| purple | `#B39DDB` | `#251F2D` | `#B39DDB80` |
| orange | `#FFB74D` | `#2D251F` | `#FFB74D80` |
| yellow | `#FFF176` | `#2D2D1F` | `#FFF17680` |
| gray | `#90A4AE` | `#1F2222` | `#90A4AE80` |
| cyan | `#4DD0E1` | `#1F2A2D` | `#4DD0E180` |
| pink | `#F48FB1` | `#2D1F25` | `#F48FB180` |

---

## 7. Validation Rules

### Errors (Schema Rejected)

1. Duplicate node/group/edge IDs
2. Edge references nonexistent node or group ID
3. Group parent references nonexistent group
4. Group parent cycle detected
5. Missing required fields

### Warnings (Schema Accepted)

1. Node references group that doesn't exist (rendered ungrouped)
2. Multiple edges between same endpoints without explicit IDs
3. Group has no child nodes (empty group rendered)
4. Unknown color or icon value (fallback to gray / no icon)

---

*End of Data Model Document*
