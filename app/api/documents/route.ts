import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  createDoc,
  getCollection,
  isCircleMember,
  logActivity,
} from '@/lib/data';
import { canEditCollection, VISIBILITY_ORDER } from '@/lib/permissions';
import type { Visibility } from '@/lib/types';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  let body: {
    title?: string;
    icon?: string;
    visibility?: string;
    circle_id?: number | null;
    collection_id?: number | null;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const title = (body.title ?? '').trim();
  if (!title || title.length > 120) {
    return Response.json({ error: '标题需在 1–120 字之间' }, { status: 400 });
  }

  const visibility = body.visibility as Visibility;
  if (!VISIBILITY_ORDER.includes(visibility)) {
    return Response.json({ error: '可见范围无效' }, { status: 400 });
  }

  const circleId = body.circle_id ? Number(body.circle_id) : null;
  if (visibility.startsWith('circle') && !circleId) {
    return Response.json({ error: '圈内可见的文档需要选择一个圈子' }, { status: 400 });
  }
  if (circleId && !isCircleMember(circleId, user.id)) {
    return Response.json({ error: '你不是该圈子的成员' }, { status: 403 });
  }

  const collectionId = body.collection_id ? Number(body.collection_id) : null;
  if (collectionId) {
    const collection = getCollection(collectionId);
    if (!collection) return Response.json({ error: '文档集不存在' }, { status: 404 });
    if (
      !canEditCollection(
        collection,
        user,
        isCircleMember(collection.circle_id, user.id),
      )
    ) {
      return Response.json({ error: '你没有在该文档集中创建文档的权限' }, { status: 403 });
    }
  }

  const id = createDoc({
    ownerId: user.id,
    title,
    icon: (body.icon ?? '📄').slice(0, 8) || '📄',
    visibility,
    circleId,
    collectionId,
  });
  logActivity(user.id, '创建文档', 'document', id, title);

  return Response.json({ ok: true, id });
}
