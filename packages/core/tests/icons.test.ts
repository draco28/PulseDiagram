import { describe, it, expect } from 'vitest';
import { ICON_PATHS, ICON_VIEWBOX, DEFAULT_ICON_SIZE, getIconPath, getIconSvg } from '../src/icons.js';
import { IconIdSchema } from '../src/schema/types.js';

const ALL_ICON_IDS = IconIdSchema.options;

describe('icons — data', () => {
  it('contains an entry for every IconId in the enum', () => {
    for (const id of ALL_ICON_IDS) {
      expect(ICON_PATHS[id]).toBeDefined();
      expect(typeof ICON_PATHS[id]).toBe('string');
      expect(ICON_PATHS[id].length).toBeGreaterThan(0);
    }
  });

  it('every icon fragment contains at least one SVG element', () => {
    const elementPattern = /<(path|rect|circle|ellipse|line|polygon|polyline)[^>]*\/?>/;
    for (const id of ALL_ICON_IDS) {
      expect(ICON_PATHS[id]).toMatch(elementPattern);
    }
  });

  it('uses the 24x24 Lucide viewBox', () => {
    expect(ICON_VIEWBOX).toBe('0 0 24 24');
  });

  it('has a sensible default icon size', () => {
    expect(DEFAULT_ICON_SIZE).toBe(16);
  });
});

describe('icons — getIconPath', () => {
  it('returns the same value as the ICON_PATHS map', () => {
    for (const id of ALL_ICON_IDS) {
      expect(getIconPath(id)).toBe(ICON_PATHS[id]);
    }
  });
});

describe('icons — getIconSvg', () => {
  it('returns a well-formed <svg> element with default size', () => {
    const svg = getIconSvg('server');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('width="16"');
    expect(svg).toContain('height="16"');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain(ICON_PATHS.server);
  });

  it('respects a custom size', () => {
    const svg = getIconSvg('database', 32);
    expect(svg).toContain('width="32"');
    expect(svg).toContain('height="32"');
  });

  it('respects a custom stroke colour', () => {
    const svg = getIconSvg('cloud', 16, '#FF0000');
    expect(svg).toContain('stroke="#FF0000"');
  });

  it('defaults stroke to currentColor', () => {
    const svg = getIconSvg('cloud');
    expect(svg).toContain('stroke="currentColor"');
  });
});
