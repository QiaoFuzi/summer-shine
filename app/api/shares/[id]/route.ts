import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getDoc, getShareById, logActivity, revokeShare } from '@/lib/data';
import { isOwner } from '@/lib/permissions';

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const id = Number((await params).id);
  const share = getShareById(id);
  if (!share) return Response.json({ error: '分享记录不存在' }, { status: 404 });

  const doc = getDoc(share.document_id);
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (share.created_by !== user.id && !isOwner(doc, user)) {
    return Response.json({ error: '你没有权限撤销这条分享' }, { status: 403 });
  }

  revokeShare(id);
  logActivity(user.id, '撤销分享', 'share', id, doc.title);
  return Response.json({ ok: true });
}
