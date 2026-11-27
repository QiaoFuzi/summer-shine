import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getDoc, logActivity, setDocLocked } from '@/lib/data';
import { canLockDoc } from '@/lib/permissions';

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const doc = getDoc(Number((await params).id));
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (!canLockDoc(doc, user)) {
    return Response.json({ error: '只有文档所有者或系统管理员可以锁定/解锁' }, { status: 403 });
  }

  let body: { locked?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  if (typeof body.locked !== 'boolean') {
    return Response.json({ error: 'locked 必须是布尔值' }, { status: 400 });
  }

  setDocLocked(doc.id, body.locked, user.id);
  logActivity(
    user.id,
    body.locked ? '锁定文档' : '解锁文档',
    'document',
    doc.id,
    doc.title,
  );
  return Response.json({ ok: true, is_locked: body.locked });
}
