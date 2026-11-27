/** Split a search query into normalized terms. Empty terms are ignored. */
export function searchTerms(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
}

/** Flatten Markdown into readable plain text for excerpts. */
export function stripMarkdown(content: string): string {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*`>|_~\[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Build an excerpt centred on the first search match. */
export function buildSearchExcerpt(content: string, terms: string[], length = 110): string {
  const text = stripMarkdown(content);
  if (!text) return '这篇文档还没有内容，点进去写下第一句话吧。';
  if (!terms.length) return text.slice(0, 96);

  const lower = text.toLowerCase();
  const positions = terms
    .map((term) => lower.indexOf(term))
    .filter((position) => position >= 0)
    .sort((a, b) => a - b);
  const first = positions[0] ?? 0;
  const start = Math.max(0, first - Math.floor(length / 3));
  const end = Math.min(text.length, start + length);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}
