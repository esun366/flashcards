/** Lower-case, strip accents, drop parentheticals and punctuation, collapse whitespace. */
export function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lenient typed-answer check; also accepts any single alternative from "a / b" or "a or b". */
export function answersMatch(given: string, expected: string): boolean {
  const a = normalizeAnswer(given)
  if (!a) return false
  if (a === normalizeAnswer(expected)) return true
  return expected
    .split(/\s*[/;]\s*|\s+or\s+/i)
    .some((alt) => alt.trim().length > 0 && normalizeAnswer(alt) === a)
}
