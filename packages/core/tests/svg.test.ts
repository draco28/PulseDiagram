import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportSvg } from '../src/export/svg.js';
import type { DiagramSchema } from '../src/schema/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadFixture = (name: string): DiagramSchema =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf-8'));

describe('exportSvg — structure', () => {
  it('returns a string starting with <svg', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg.startsWith('<svg')).toBe(true);
  });

  it('ends with </svg>', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
  });

  it('declares the SVG xmlns', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('uses the dark canvas background colour', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('#0D1117');
  });

  it('declares arrow markers in <defs>', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('<defs>');
    expect(svg).toContain('marker');
    expect(svg).toContain('id="arrow-arrow"');
  });
});

describe('exportSvg — shapes', () => {
  it('renders box shapes for RCA (all are box)', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('<rect');
  });

  it('renders diamond nodes with polygon (Crypto has risk-manager diamond)', async () => {
    const svg = await exportSvg(loadFixture('crypto-futures-agent'));
    expect(svg).toContain('<polygon');
  });

  it('renders hexagon nodes with polygon (Crypto has strategy-obj hexagon)', async () => {
    const svg = await exportSvg(loadFixture('crypto-futures-agent'));
    const polygons = svg.match(/<polygon/g);
    expect(polygons).not.toBeNull();
    expect(polygons!.length).toBeGreaterThanOrEqual(2);
  });

  it('renders circle nodes with <circle>', async () => {
    const svg = await exportSvg(loadFixture('pulsehive-manifold'));
    expect(svg).toContain('<circle');
  });

  it('renders cylinder nodes with ellipse and path (RCA has cylinder nodes)', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('<ellipse');
  });
});

describe('exportSvg — edges', () => {
  it('renders edges as <path> elements', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg.match(/<path/g)?.length).toBeGreaterThan(0);
  });

  it('applies stroke-dasharray for dashed edges', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    expect(svg).toContain('stroke-dasharray');
  });
});

describe('exportSvg — text escaping', () => {
  it('escapes ampersands in labels', async () => {
    const schema: DiagramSchema = {
      id: 't',
      title: 'Escape test',
      direction: 'TB',
      nodes: [
        { id: 'a', label: 'A & B', shape: 'box' },
        { id: 'b', label: '<script>', shape: 'box' },
      ],
      edges: [
        { from: { type: 'node', id: 'a' }, to: { type: 'node', id: 'b' }, style: 'solid', arrowHead: 'arrow' },
      ],
      groups: [],
    };
    const svg = await exportSvg(schema);
    expect(svg).toContain('A &amp; B');
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).not.toContain('<script>');
  });
});

describe('exportSvg — groups', () => {
  it('renders group backgrounds for RCA', async () => {
    const svg = await exportSvg(loadFixture('rca-accelerator'));
    // RCA has 5 groups; at least 5 rect elements for backgrounds plus
    // node rects. Just assert that rect occurs multiple times.
    const rects = svg.match(/<rect/g);
    expect(rects).not.toBeNull();
    expect(rects!.length).toBeGreaterThan(5);
  });
});

describe('exportSvg — fixtures', () => {
  it('produces non-empty output for all three fixtures', async () => {
    for (const name of ['rca-accelerator', 'pulsehive-manifold', 'crypto-futures-agent']) {
      const svg = await exportSvg(loadFixture(name));
      expect(svg.length).toBeGreaterThan(1000);
    }
  });

  it('exports RCA under 1 second', async () => {
    const start = performance.now();
    await exportSvg(loadFixture('rca-accelerator'));
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(1000);
  });
});
