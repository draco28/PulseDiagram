/**
 * Dark-mode colour palette for Pulse Diagram.
 *
 * Three-tier contrast system:
 *   1. Canvas background (deep dark)
 *   2. Group backgrounds (subtle tint of the group's colour)
 *   3. Node fills (vibrant, high contrast against canvas)
 *
 * Named colours map to fixed hex values — never allow arbitrary hex from the
 * agent. This keeps the visual identity consistent and prevents LLM
 * hallucinations from producing off-palette values.
 *
 * See spec section 3.2 (Color Palette).
 */

import type { PaletteColor } from './schema/types.js';

// ---------------------------------------------------------------------------
// Canvas and text constants
// ---------------------------------------------------------------------------

export const CANVAS_BG = '#0D1117' as const;
export const NODE_TEXT = '#E6EDF3' as const;
export const GROUP_LABEL = '#8B949E' as const;
export const EDGE_LABEL = '#8B949E' as const;
export const DEFAULT_EDGE = '#484F58' as const;

// ---------------------------------------------------------------------------
// Colour maps
// ---------------------------------------------------------------------------

/** Vibrant fills for nodes, sitting on top of the dark canvas. */
export const NODE_FILLS: Record<PaletteColor, string> = {
  red: '#FF6B6B',
  blue: '#4ECDC4',
  green: '#95E77E',
  purple: '#B39DDB',
  orange: '#FFB74D',
  yellow: '#FFF176',
  gray: '#90A4AE',
  cyan: '#4DD0E1',
  pink: '#F48FB1',
};

/** Subtle tinted backgrounds for group containers. */
export const GROUP_BG: Record<PaletteColor, string> = {
  red: '#2D1F1F',
  blue: '#1F2D2B',
  green: '#1F2D1F',
  purple: '#251F2D',
  orange: '#2D251F',
  yellow: '#2D2D1F',
  gray: '#1F2222',
  cyan: '#1F2A2D',
  pink: '#2D1F25',
};

/** Group borders — same hue as NODE_FILLS with ~50% alpha (0x80). */
export const GROUP_BORDER: Record<PaletteColor, string> = {
  red: '#FF6B6B80',
  blue: '#4ECDC480',
  green: '#95E77E80',
  purple: '#B39DDB80',
  orange: '#FFB74D80',
  yellow: '#FFF17680',
  gray: '#90A4AE80',
  cyan: '#4DD0E180',
  pink: '#F48FB180',
};

// ---------------------------------------------------------------------------
// Accessors (thin wrappers for ergonomic call sites)
// ---------------------------------------------------------------------------

export function getNodeFill(colour: PaletteColor): string {
  return NODE_FILLS[colour];
}

export function getGroupBg(colour: PaletteColor): string {
  return GROUP_BG[colour];
}

export function getGroupBorder(colour: PaletteColor): string {
  return GROUP_BORDER[colour];
}
