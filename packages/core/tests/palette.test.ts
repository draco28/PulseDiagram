import { describe, it, expect } from 'vitest';
import {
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
} from '../src/palette.js';
import type { PaletteColor } from '../src/schema/types.js';

const COLORS: readonly PaletteColor[] = [
  'red',
  'blue',
  'green',
  'purple',
  'orange',
  'yellow',
  'gray',
  'cyan',
  'pink',
];

const HEX6 = /^#[0-9A-F]{6}$/i;
const HEX8 = /^#[0-9A-F]{8}$/i;

describe('palette — canvas & text constants', () => {
  it('canvas background is #0D1117', () => {
    expect(CANVAS_BG).toBe('#0D1117');
  });

  it('node text colour is #E6EDF3', () => {
    expect(NODE_TEXT).toBe('#E6EDF3');
  });

  it('group label colour is #8B949E', () => {
    expect(GROUP_LABEL).toBe('#8B949E');
  });

  it('edge label colour is #8B949E', () => {
    expect(EDGE_LABEL).toBe('#8B949E');
  });

  it('default edge colour is #484F58', () => {
    expect(DEFAULT_EDGE).toBe('#484F58');
  });
});

describe('palette — NODE_FILLS', () => {
  it('exposes all 9 palette colours', () => {
    for (const colour of COLORS) {
      expect(NODE_FILLS[colour]).toBeDefined();
    }
  });

  it('all node fills are valid 6-digit hex strings', () => {
    for (const colour of COLORS) {
      expect(NODE_FILLS[colour]).toMatch(HEX6);
    }
  });

  it('getNodeFill returns the same value as the map', () => {
    for (const colour of COLORS) {
      expect(getNodeFill(colour)).toBe(NODE_FILLS[colour]);
    }
  });
});

describe('palette — GROUP_BG', () => {
  it('exposes all 9 palette colours', () => {
    for (const colour of COLORS) {
      expect(GROUP_BG[colour]).toBeDefined();
    }
  });

  it('all group backgrounds are valid 6-digit hex strings', () => {
    for (const colour of COLORS) {
      expect(GROUP_BG[colour]).toMatch(HEX6);
    }
  });

  it('getGroupBg returns the same value as the map', () => {
    for (const colour of COLORS) {
      expect(getGroupBg(colour)).toBe(GROUP_BG[colour]);
    }
  });
});

describe('palette — GROUP_BORDER', () => {
  it('exposes all 9 palette colours', () => {
    for (const colour of COLORS) {
      expect(GROUP_BORDER[colour]).toBeDefined();
    }
  });

  it('all group borders are valid 8-digit hex strings (with alpha)', () => {
    for (const colour of COLORS) {
      expect(GROUP_BORDER[colour]).toMatch(HEX8);
    }
  });

  it('getGroupBorder returns the same value as the map', () => {
    for (const colour of COLORS) {
      expect(getGroupBorder(colour)).toBe(GROUP_BORDER[colour]);
    }
  });
});
