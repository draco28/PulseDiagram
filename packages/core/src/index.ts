// @pulse-diagram/core public API

// Schema types and Zod schemas
export type {
  DiagramSchema,
  Node,
  Edge,
  Group,
  EndpointRef,
  PaletteColor,
  EdgeColor,
  NodeShape,
  ArrowType,
  Direction,
  LineStyle,
  IconId,
} from './schema/types.js';
export {
  DiagramSchemaSchema,
  NodeSchema,
  EdgeSchema,
  GroupSchema,
  EndpointRefSchema,
  PaletteColorSchema,
  EdgeColorSchema,
  NodeShapeSchema,
  ArrowTypeSchema,
  DirectionSchema,
  LineStyleSchema,
  IconIdSchema,
} from './schema/types.js';

// Validation
export { validate, type ValidationResult } from './schema/validate.js';
export { applyDefaults } from './schema/defaults.js';

// Palette
export {
  CANVAS_BG,
  NODE_TEXT,
  GROUP_LABEL,
  EDGE_LABEL,
  DEFAULT_EDGE,
  NODE_FILLS,
  GROUP_BG,
  GROUP_BORDER,
  getNodeFill,
  getGroupBg,
  getGroupBorder,
} from './palette.js';

// Icons
export { ICON_PATHS, ICON_VIEWBOX, DEFAULT_ICON_SIZE, getIconPath, getIconSvg } from './icons.js';

// Layout
export { layoutDiagram, directionToElk } from './layout/elk-layout.js';
export type {
  LayoutResult,
  PositionedNode,
  PositionedEdge,
  PositionedGroup,
  Point,
} from './layout/types.js';

// Export
export { exportSvg, type SvgExportOptions } from './export/svg.js';

// Thumbnail
export {
  generateThumbnail,
  DEFAULT_THUMBNAIL_WIDTH,
  DEFAULT_THUMBNAIL_HEIGHT,
  type ThumbnailOptions,
} from './thumbnail.js';
