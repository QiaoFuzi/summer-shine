import { readFile } from 'node:fs/promises';
import path from 'node:path';

const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const match = /^([a-f0-9]{32})\.(png|jpg|gif|webp)$/.exec(name);
  if (!match) return new Response('Not found', { status: 404 });

  try {
    const data = await readFile(path.join(process.cwd(), 'data', 'uploads', name));
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[match[2]],
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
