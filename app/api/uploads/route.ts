import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';

const MAX_SIZE = 10 * 1024 * 1024;
const MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: '没有收到图片文件' }, { status: 400 });
  }
  const extension = MIME_EXT[file.type];
  if (!extension) {
    return Response.json({ error: '仅支持 PNG / JPG / GIF / WebP 图片' }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: '图片不能超过 10MB' }, { status: 400 });
  }

  const name = `${randomBytes(16).toString('hex')}.${extension}`;
  const directory = path.join(process.cwd(), 'data', 'uploads');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, name), Buffer.from(await file.arrayBuffer()));

  return Response.json({
    ok: true,
    name,
    url: `/api/uploads/${name}`,
  });
}
