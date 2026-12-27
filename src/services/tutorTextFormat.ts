const TABLE_SEPARATOR_LINE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;
const HEADING_PREFIX = /^[ \t]{0,3}#{1,6}[ \t]+/;

/**
 * Converts stray Markdown markers from tutor replies into calm plain text.
 * Keeps short paragraphs, numbered lines, and simple lists readable.
 */
export function formatTutorText(input: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    return '';
  }

  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    if (TABLE_SEPARATOR_LINE.test(rawLine)) {
      continue;
    }

    let line = rawLine.replace(HEADING_PREFIX, '');
    if (line.includes('|')) {
      const cells = line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cell.trim())
        .filter((cell) => cell.length > 0);
      line = cells.length >= 2 ? cells.join(' · ') : line.replace(/\|/g, ' ');
    }

    line = line
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .replace(/`+/g, '');

    cleanedLines.push(line);
  }

  return cleanedLines
    .join('\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
