import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  deleteDoc,
  getCollection,
  getDoc,
  isCircleMember,
  logActivity,
  updateDocWithVersion,
} from '@/lib/data';
import { canEditCollection, isOwner, VISIBILITY_ORDER } from '@/lib/permissions';
import { canEditDocContent, docIsLocked, getDocAccessContext } from '@/lib/doc-access';
import type { Visibility } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const id = Number((await params).id);
  const doc = getDoc(id);
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  const access = getDocAccessContext(doc, user);

  if (docIsLocked(access)) {
    return Response.json(
      { error: '文档已锁定，只有所有者或系统管理员解锁后才能编辑' },
      { status: 403 },
    );
  }
  if (!canEditDocContent(access, user)) {
    return Response.json({ error: '你没有编辑这份文档的权限' }, { status: 403 });
  }

  let body: {
    title?: string;
    content?: string;
    icon?: string;
    visibility?: string;
    circle_id?: number | null;
    collection_id?: number | null;
    forceVersion?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const patch: {
    title?: string;
    content?: string;
    icon?: string;
    visibility?: Visibility;
    circle_id?: number | null;
    collection_id?: number | null;
  } = {};

  if (body.title !== undefined) {
    const title = body.title.trim();
    if (!title || title.length > 120) {
      return Response.json({ error: '标题需在 1–120 字之间' }, { status: 400 });
    }
    patch.title = title;
  }
  if (body.content !== undefined) patch.content = String(body.content);
  if (body.icon !== undefined) patch.icon = String(body.icon).slice(0, 8) || '📄';

  // Only the owner may change sharing settings, even if others can edit content.
  if (
    body.visibility !== undefined ||
    body.circle_id !== undefined ||
    body.collection_id !== undefined
  ) {
    if (!isOwner(doc, user)) {
      return Response.json({ error: '只有文档所有者可以调整可见范围' }, { status: 403 });
    }
    const visibility = (body.visibility ?? doc.visibility) as Visibility;
    if (!VISIBILITY_ORDER.includes(visibility)) {
      return Response.json({ error: '可见范围无效' }, { status: 400 });
    }
    const circleId =
      body.circle_id !== undefined
        ? body.circle_id
          ? Number(body.circle_id)
          : null
        : doc.circle_id;
    if (visibility.startsWith('circle') && !circleId) {
      return Response.json({ error: '圈内可见的文档需要选择一个圈子' }, { status: 400 });
    }
    if (circleId && !isCircleMember(circleId, user.id)) {
      return Response.json({ error: '你不是该圈子的成员' }, { status: 403 });
    }
    patch.visibility = visibility;
    patch.circle_id = circleId;

    if (body.collection_id !== undefined) {
      const targetId = body.collection_id ? Number(body.collection_id) : null;
      if (targetId) {
        const target = getCollection(targetId);
        if (!target) return Response.json({ error: '文档集不存在' }, { status: 404 });
        if (
          !canEditCollection(
            target,
            user,
            isCircleMember(target.circle_id, user.id),
          )
        ) {
          return Response.json({ error: '你没有在该文档集中编辑文档的权限' }, { status: 403 });
        }
      }
      patch.collection_id = targetId;
    }
  }

  const snapshot =
    (patch.title !== undefined && patch.title !== doc.title) ||
    (patch.content !== undefined && patch.content !== doc.content) ||
    (patch.icon !== undefined && patch.icon !== doc.icon);
  updateDocWithVersion(doc, patch, snapshot, user.id, user.name, {
    force: body.forceVersion === true,
  });
  logActivity(user.id, '更新文档', 'document', id, patch.title ?? doc.title);
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const id = Number((await params).id);
  const doc = getDoc(id);
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (docIsLocked(getDocAccessContext(doc, user))) {
    return Response.json({ error: '文档已锁定，请先解锁再删除' }, { status: 403 });
  }
  if (!isOwner(doc, user)) {
    return Response.json({ error: '只有文档所有者可以删除' }, { status: 403 });
  }
  deleteDoc(id);
  logActivity(user.id, '删除文档', 'document', id, doc.title);
  return Response.json({ ok: true });
}
