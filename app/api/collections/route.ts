import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { createCollection, isCircleMember, logActivity } from '@/lib/data';
import { VISIBILITY_ORDER } from '@/lib/permissions';
import type { Visibility } from '@/lib/types';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  let body: {
    title?: string;
    description?: string;
    icon?: string;
    visibility?: string;
    circle_id?: number | null;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const title = (body.title ?? '').trim();
  if (title.length < 2 || title.length > 80) {
    return Response.json({ error: '文档集名称需在 2–80 字之间' }, { status: 400 });
  }
  const visibility = body.visibility as Visibility;
  if (!VISIBILITY_ORDER.includes(visibility)) {
    return Response.json({ error: '可见范围无效' }, { status: 400 });
  }
  const circleId = body.circle_id ? Number(body.circle_id) : null;
  if (visibility.startsWith('circle') && !circleId) {
    return Response.json({ error: '圈内可见的文档集需要选择一个圈子' }, { status: 400 });
  }
  if (circleId && !isCircleMember(circleId, user.id)) {
    return Response.json({ error: '你不是该圈子的成员' }, { status: 403 });
  }

  const id = createCollection({
    ownerId: user.id,
    circleId,
    title,
    description: String(body.description ?? '').slice(0, 300),
    icon: (body.icon ?? '📚').slice(0, 8) || '📚',
    visibility,
  });
  logActivity(user.id, '创建文档集', 'collection', id, title);
  return Response.json({ ok: true, id });
}
