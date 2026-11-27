import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { createUserFont, getUserFont } from '@/lib/data';
import { customFontKey } from '@/lib/fonts';

const MAX_SIZE = 20 * 1024 * 1024;
const FONT_TYPES: Record<string, string> = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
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
    return Response.json({ error: '没有收到字体文件' }, { status: 400 });
  }

  const originalName = file.name || '我的字体';
  const extension = originalName.split('.').pop()?.toLowerCase() ?? '';
  const contentType = FONT_TYPES[extension];
  if (!contentType) {
    return Response.json({ error: '仅支持 woff2 / woff / ttf / otf 字体文件' }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: '字体文件不能超过 20MB' }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: '字体文件为空' }, { status: 400 });
  }

  const fileName = `${randomBytes(16).toString('hex')}.${extension}`;
  const directory = path.join(process.cwd(), 'data', 'fonts');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, fileName), Buffer.from(await file.arrayBuffer()));

  const displayName =
    originalName.replace(/\.[^.]+$/, '').slice(0, 60) || `我的字体 ${Date.now()}`;
  const id = createUserFont({
    userId: user.id,
    displayName,
    fileName,
    contentType,
    size: file.size,
  });

  return Response.json({
    ok: true,
    id,
    key: customFontKey(id),
    name: displayName,
    url: `/api/fonts/${id}/file`,
    font: getUserFont(id),
  });
}
