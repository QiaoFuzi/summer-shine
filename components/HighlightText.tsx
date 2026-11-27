import type { ReactNode } from 'react';

type Range = { start: number; end: number };

function matchRanges(text: string, terms: string[]): Range[] {
  if (!text || !terms.length) return [];
  const lower = text.toLowerCase();
  const ranges: Range[] = [];

  for (const term of terms) {
    if (!term) continue;
    let from = 0;
    while (from <= lower.length - term.length) {
      const at = lower.indexOf(term, from);
      if (at < 0) break;
      ranges.push({ start: at, end: at + term.length });
      from = at + term.length;
    }
  }

  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Range[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

export function HighlightText({
  text,
  terms,
  className = '',
}: {
  text: string;
  terms?: string[];
  className?: string;
}) {
  const ranges = matchRanges(text, terms ?? []);
  if (!ranges.length) return <span className={className}>{text}</span>;

  const nodes: ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((range, index) => {
    if (range.start > cursor) nodes.push(text.slice(cursor, range.start));
    nodes.push(
      <mark
        key={`${range.start}-${range.end}-${index}`}
        className="rounded bg-sun-100 px-0.5 font-semibold text-sun-900"
      >
        {text.slice(range.start, range.end)}
      </mark>,
    );
    cursor = range.end;
  });
  if (cursor < text.length) nodes.push(text.slice(cursor));

  return <span className={className}>{nodes}</span>;
}
