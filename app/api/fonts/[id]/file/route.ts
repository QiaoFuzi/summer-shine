import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getUserFont } from '@/lib/data';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const id = Number((await params).id);
  const font = Number.isInteger(id) ? getUserFont(id) : undefined;
  if (!font) return new Response('Not found', { status: 404 });

  try {
    const data = await readFile(path.join(process.cwd(), 'data', 'fonts', font.file_name));
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': font.content_type,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
