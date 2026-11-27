import { getCurrentUser } from '@/lib/auth';
import { getUserFont, getPreferences, updatePreferences } from '@/lib/data';
import { customFontIdFromKey, isSystemFont, normalizeFontScale } from '@/lib/fonts';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  return Response.json({ preferences: getPreferences(user.id) });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });

  let body: { font_scale?: number; font_family?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const patch: { font_scale?: number; font_family?: string } = {};

  if (body.font_scale !== undefined) {
    const scale = normalizeFontScale(body.font_scale);
    if (scale === null) {
      return Response.json({ error: '字号缩放需为 50–200 之间 10 的倍数' }, { status: 400 });
    }
    patch.font_scale = scale;
  }

  if (body.font_family !== undefined) {
    const key = String(body.font_family);
    if (isSystemFont(key)) {
      patch.font_family = key;
    } else {
      const fontId = customFontIdFromKey(key);
      const font = fontId ? getUserFont(fontId) : undefined;
      if (!font || font.user_id !== user.id) {
        return Response.json({ error: '字体不存在或不属于你' }, { status: 400 });
      }
      patch.font_family = key;
    }
  }

  if (!Object.keys(patch).length) {
    return Response.json({ error: '没有需要保存的设置' }, { status: 400 });
  }

  return Response.json({ ok: true, preferences: updatePreferences(user.id, patch) });
}
