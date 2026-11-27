import { readFile } from 'node:fs/promises';
import path from 'node:path';

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

const MAX_REMOTE_BYTES = 12 * 1024 * 1024;

/**
 * Turn image references in generated PDF HTML into inline data URLs.
 * A headless print pass has no session and no reliable network access, so
 * relative upload links would otherwise render as broken images.
 */
const FETCH_CONCURRENCY = 4;

async function mapConcurrent<T, R>(
  items: T[],
  work: (item: T) => Promise<R>,
  limit: number,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await work(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function embedImagesInHtml(html: string): Promise<string> {
  const tags = Array.from(html.matchAll(/<img\b[^>]*>/g)).map((match) => match[0]);
  const resolved = new Map<string, string | null>();
  const embedded = await mapConcurrent(
    tags,
    async (tag) => {
      const srcMatch = /\bsrc="([^"]*)"/.exec(tag);
      if (!srcMatch) return null;
      const source = srcMatch[1].replace(/&amp;/g, '&');
      if (!resolved.has(source)) resolved.set(source, await toDataUrl(source));
      const dataUrl = resolved.get(source);
      return dataUrl ? { tag, srcAttribute: srcMatch[0], dataUrl } : null;
    },
    FETCH_CONCURRENCY,
  );

  let result = html;
  for (const item of embedded) {
    if (item) result = result.replace(item.tag, item.tag.replace(item.srcAttribute, `src="${item.dataUrl}"`));
  }
  return result;
}

async function toDataUrl(source: string): Promise<string | null> {
  if (!source || source.startsWith('data:')) return null;

  if (source.startsWith('/api/uploads/')) {
    const name = source.slice('/api/uploads/'.length);
    if (!/^[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(name)) return null;
    try {
      const data = await readFile(path.join(process.cwd(), 'data', 'uploads', name));
      return `data:${MIME[name.split('.').pop() as string]};base64,${data.toString('base64')}`;
    } catch {
      return null;
    }
  }

  if (/^https?:\/\//i.test(source)) {
    try {
      const response = await fetch(source, {
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      });
      if (!response.ok) return null;
      const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(mime)) return null;
      const length = Number(response.headers.get('content-length') ?? 0);
      if (length > MAX_REMOTE_BYTES) return null;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > MAX_REMOTE_BYTES) return null;
      return `data:${mime};base64,${buffer.toString('base64')}`;
    } catch {
      return null;
    }
  }

  return null;
}
