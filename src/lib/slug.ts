const SLUG_REGEX = /[^a-z0-9]+/g;

const SPECIAL_REPLACEMENTS: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
};

export function slugify(input: string | null | undefined): string {
  if (!input) return 'car';

  const normalized = input
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß|æ|œ/g, (ch) => SPECIAL_REPLACEMENTS[ch] || ch)
    .toLowerCase()
    .replace(SLUG_REGEX, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  return normalized || 'car';
}

export function isValidSlug(s: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
}

export function ensureUniqueSlug(
  base: string,
  existingIds: Iterable<string>,
): string {
  const taken = new Set(existingIds);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
