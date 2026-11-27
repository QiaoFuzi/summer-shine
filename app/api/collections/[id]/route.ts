import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  deleteCollection,
  getCollection,
  isCircleMember,
  logActivity,
  updateCollection,
} from '@/lib/data';
import { VISIBILITY_ORDER } from '@/lib/permissions';
import type { Visibility } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection) return Response.json({ error: '文档集不存在' }, { status: 404 });
  if (collection.owner_id !== user.id) {
    return Response.json({ error: '只有文档集所有者可以调整设置' }, { status: 403 });
  }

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

  const patch: Parameters<typeof updateCollection>[1] = {};
  if (body.title !== undefined) {
    const title = body.title.trim();
    if (title.length < 2 || title.length > 80) {
      return Response.json({ error: '文档集名称需在 2–80 字之间' }, { status: 400 });
    }
    patch.title = title;
  }
  if (body.description !== undefined) patch.description = String(body.description).slice(0, 300);
  if (body.icon !== undefined) patch.icon = String(body.icon).slice(0, 8) || '📚';

  if (body.visibility !== undefined || body.circle_id !== undefined) {
    const visibility = (body.visibility ?? collection.visibility) as Visibility;
    if (!VISIBILITY_ORDER.includes(visibility)) {
      return Response.json({ error: '可见范围无效' }, { status: 400 });
    }
    const circleId =
      body.circle_id !== undefined
        ? body.circle_id
          ? Number(body.circle_id)
          : null
        : collection.circle_id;
    if (visibility.startsWith('circle') && !circleId) {
      return Response.json({ error: '圈内可见的文档集需要选择一个圈子' }, { status: 400 });
    }
    if (circleId && !isCircleMember(circleId, user.id)) {
      return Response.json({ error: '你不是该圈子的成员' }, { status: 403 });
    }
    patch.visibility = visibility;
    patch.circle_id = circleId;
  }

  updateCollection(id, patch);
  logActivity(user.id, '更新文档集', 'collection', id, patch.title ?? collection.title);
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection) return Response.json({ error: '文档集不存在' }, { status: 404 });
  if (collection.owner_id !== user.id) {
    return Response.json({ error: '只有文档集所有者可以删除' }, { status: 403 });
  }
  deleteCollection(id);
  logActivity(user.id, '删除文档集', 'collection', id, collection.title);
  return Response.json({ ok: true });
}
