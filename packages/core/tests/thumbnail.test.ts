import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateThumbnail, DEFAULT_THUMBNAIL_WIDTH, DEFAULT_THUMBNAIL_HEIGHT } from '../src/thumbnail.js';
import type { DiagramSchema } from '../src/schema/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadFixture = (name: string): DiagramSchema =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf-8'));

describe('generateThumbnail — structure', () => {
  it('returns an SVG string', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
  });

  it('uses default 300x200 dimensions', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg).toContain(`width="${DEFAULT_THUMBNAIL_WIDTH}"`);
    expect(svg).toContain(`height="${DEFAULT_THUMBNAIL_HEIGHT}"`);
  });

  it('respects custom dimensions', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'), { width: 200, height: 150 });
    expect(svg).toContain('width="200"');
    expect(svg).toContain('height="150"');
  });

  it('uses the dark canvas background', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg).toContain('#0D1117');
  });
});

describe('generateThumbnail — simplification', () => {
  it('omits node labels (no <text> elements)', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg).not.toContain('<text');
  });

  it('omits icon SVG fragments', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    // Icons use stroke-linecap which is characteristic of Lucide's inner SVG.
    expect(svg).not.toContain('stroke-linecap');
  });

  it('omits arrow markers', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg).not.toContain('<marker');
    expect(svg).not.toContain('marker-end');
  });

  it('contains coloured node shapes', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    // RCA has multiple nodes; each produces a rect or circle or polygon.
    const shapeCount = (svg.match(/<(rect|circle|polygon)/g) ?? []).length;
    expect(shapeCount).toBeGreaterThan(5);
  });

  it('contains edge lines', async () => {
    const svg = await generateThumbnail(loadFixture('rca-accelerator'));
    expect(svg).toContain('<path');
  });
});

describe('generateThumbnail — fixtures', () => {
  it.each(['rca-accelerator', 'pulsehive-manifold', 'crypto-futures-agent'])(
    '%s produces a valid non-empty thumbnail',
    async (name) => {
      const svg = await generateThumbnail(loadFixture(name));
      expect(svg.length).toBeGreaterThan(300);
    },
  );
});
