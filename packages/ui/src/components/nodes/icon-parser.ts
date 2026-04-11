/**
 * Parses an icon SVG fragment from @pulse-diagram/core into an array of
 * React elements via `createElement`.
 *
 * The inputs come from `ICON_PATHS` which were extracted at build time
 * from the `lucide-static` package — trusted static data, not user
 * input. We avoid any raw HTML injection by doing a small tag-level
 * parse and constructing React elements directly.
 *
 * Supported tags: rect, circle, ellipse, line, path, polygon, polyline.
 * (These are the only ones Lucide icons use.)
 */

import { createElement, type ReactElement } from 'react';

const TAG_PATTERN = /<(\w+)([^/>]*?)\s*\/>/g;
const ATTR_PATTERN = /([\w:-]+)="([^"]*)"/g;

const SUPPORTED_TAGS = new Set([
  'rect',
  'circle',
  'ellipse',
  'line',
  'path',
  'polygon',
  'polyline',
]);

export function parseIconElements(svgFragment: string): ReactElement[] {
  const elements: ReactElement[] = [];
  let index = 0;

  for (const tagMatch of svgFragment.matchAll(TAG_PATTERN)) {
    const tag = tagMatch[1];
    if (tag === undefined || !SUPPORTED_TAGS.has(tag)) continue;

    const rawAttrs = tagMatch[2] ?? '';
    const props: Record<string, string> = { key: String(index) };

    for (const attrMatch of rawAttrs.matchAll(ATTR_PATTERN)) {
      const name = attrMatch[1];
      const value = attrMatch[2];
      if (name === undefined || value === undefined) continue;
      const propName = toReactAttrName(name);
      props[propName] = value;
    }

    elements.push(createElement(tag, props));
    index += 1;
  }

  return elements;
}

function toReactAttrName(name: string): string {
  if (name === 'class') return 'className';
  if (!name.includes('-')) return name;
  return name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}
