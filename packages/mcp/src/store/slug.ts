/**
 * Slug generation with collision handling.
 *
 * Rules:
 *   - Lowercase
 *   - Replace runs of non-alphanumeric characters with a single hyphen
 *   - Strip leading/trailing hyphens
 *   - Empty input falls back to "untitled"
 *   - Collisions resolved with a numeric suffix (-2, -3, ...)
 */

const FALLBACK_SLUG = 'untitled';

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.length > 0 ? cleaned : FALLBACK_SLUG;
}

export function ensureUniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}
