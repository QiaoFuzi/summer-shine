import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { deleteUserFont, getPreferences, getUserFont, updatePreferences } from '@/lib/data';
import { customFontIdFromKey } from '@/lib/fonts';

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const id = Number((await params).id);
  const font = getUserFont(id);
  if (!font || font.user_id !== user.id) {
    return Response.json({ error: '字体不存在或不属于你' }, { status: 404 });
  }

  deleteUserFont(id, user.id);
  try {
    await unlink(path.join(process.cwd(), 'data', 'fonts', font.file_name));
  } catch {
    // The DB row is gone; a missing file is fine.
  }

  const preferences = getPreferences(user.id);
  if (customFontIdFromKey(preferences.font_family) === id) {
    updatePreferences(user.id, { font_family: 'system' });
  }

  return Response.json({ ok: true });
}
