# UI/UX Specification

> **Product**: Pulse Diagram
> **Version**: 1.0 (MVP)
> **Date**: 2026-04-09
> **Design System**: Custom dark-mode, React Flow canvas

---

## 1. Design Principles

1. **Dark-mode only** — Canvas background `#0D1117`, optimized for screenshots and presentations
2. **Zero onboarding** — `npx pulse-diagram serve` opens browser, ready to receive MCP commands
3. **Agent-first, human-second** — Primary input is AI-generated JSON; UI is for refinement
4. **Three-tier contrast** — Canvas (dark) → Group backgrounds (subtle tint) → Node fills (vibrant)

---

## 2. Navigation Structure

```
Dashboard → Project View → Diagram Canvas
(all projects)  (diagrams in project)  (interactive diagram)
```

Navigation via breadcrumb: `Dashboard > RCA Accelerator > High-Level Architecture`

---

## 3. Dashboard (Home Screen)

**Layout**: Grid of project cards on dark background (`#0D1117`)

**Project Card**:
- Project name (large, white text `#E6EDF3`)
- Description (gray `#8B949E`, truncated to 2 lines)
- Diagram count: "5 diagrams"
- Last updated: "Modified 2h ago"
- Hover: subtle border glow

**Actions**:
- Click card → navigate to Project View
- [+] button → create new project (modal: name + description)
- Kebab menu → delete project (with confirmation)

**Empty State**: "Create your first diagram with Claude Code" hint with MCP config instructions.

---

## 4. Project View

**Layout**: Grid of diagram cards with thumbnails

**Diagram Card**:
- SVG thumbnail (300x200, auto-generated simplified preview)
- Diagram title
- Last updated timestamp
- Node count badge

**Actions**:
- Click card → navigate to Diagram Canvas
- [+] button → create blank diagram
- Kebab menu → delete diagram, export diagram
- Back arrow → return to Dashboard

---

## 5. Diagram Canvas

**Layout**: Full-screen React Flow canvas

**Canvas Features**:
- Dark background (`#0D1117`)
- Pan and zoom (React Flow built-in)
- Minimap (bottom-right, toggleable)
- Node drag to reposition

**Toolbar** (top bar):
- Back arrow → return to Project View
- Diagram title (editable inline)
- [Re-layout] button → re-run ELK.js
- [Export ▼] dropdown → SVG / PNG / PDF / JSON
- [Minimap] toggle

---

## 6. Property Sidebar

Collapsible right panel, appears when a node, edge, or group is selected.

**For Nodes**:
| Field | Input Type |
|-------|-----------|
| Label | Text input |
| Sublabel | Text input |
| Shape | Dropdown (box, cylinder, diamond, hexagon, pill, circle) |
| Icon | Dropdown (38 curated icons) |
| Color | Color swatches (9 palette colors) |
| Group | Dropdown (existing groups) |
| Annotations | Editable list (add/remove items) |

**For Edges**:
| Field | Input Type |
|-------|-----------|
| Label | Text input |
| Style | Radio (solid, dashed, dotted) |
| Arrow Head | Radio (arrow, diamond, circle, none) |
| Arrow Tail | Radio (arrow, diamond, circle, none) |
| Color | Color swatches |

**For Groups**:
| Field | Input Type |
|-------|-----------|
| Label | Text input |
| Color | Color swatches |
| Style | Radio (solid, dashed, dotted) |
| Direction | Radio (TB, BT, LR, RL) |
| Order | Number input |

All changes immediately update the rendered diagram and persist to the JSON file.

---

## 7. Custom Node Rendering

Each node renders:
1. **Shape**: Outer boundary (box=rounded rect, cylinder=ellipse+rect, diamond=rotated square, hexagon=6-sided, pill=fully rounded, circle)
2. **Fill color**: From palette with slight gradient for depth
3. **Icon**: 16x16 SVG rendered top-center
4. **Label**: Primary text, centered, white (`#E6EDF3`)
5. **Sublabel**: Smaller text below label, gray (`#8B949E`)
6. **Annotations**: Small bulleted list below sublabel

Node dimensions auto-expand to fit content.

---

## 8. Custom Edge Rendering

- **Line style**: solid / dashed / dotted stroke
- **Arrow head/tail**: arrow, diamond, circle, or none markers
- **Label**: Small tag at midpoint with semi-transparent dark background
- **Color**: From palette or default gray (`#484F58`)

---

## 9. Group Rendering

- Rounded rectangle background (GROUP_BG color)
- Border (GROUP_BORDER color with style: solid/dashed/dotted)
- Label at top-left corner (smaller font, `#8B949E`)
- Nested groups render inside parent groups

---

## 10. Color Palette

| Color | Node Fill | Group BG | Group Border |
|-------|-----------|----------|-------------|
| red | `#FF6B6B` | `#2D1F1F` | `#FF6B6B80` |
| blue | `#4ECDC4` | `#1F2D2B` | `#4ECDC480` |
| green | `#95E77E` | `#1F2D1F` | `#95E77E80` |
| purple | `#B39DDB` | `#251F2D` | `#B39DDB80` |
| orange | `#FFB74D` | `#2D251F` | `#FFB74D80` |
| yellow | `#FFF176` | `#2D2D1F` | `#FFF17680` |
| gray | `#90A4AE` | `#1F2222` | `#90A4AE80` |
| cyan | `#4DD0E1` | `#1F2A2D` | `#4DD0E180` |
| pink | `#F48FB1` | `#2D1F25` | `#F48FB180` |

Text: Node `#E6EDF3`, Group label `#8B949E`, Edge label `#8B949E`, Default edge `#484F58`

---

## 11. Accessibility

- WCAG 2.1 AA as goal (not hard requirement for MVP)
- Keyboard navigation for toolbar and sidebar
- Focus indicators on interactive elements
- Desktop-only: Chrome and Firefox primary targets

---

*End of UI/UX Specification*
