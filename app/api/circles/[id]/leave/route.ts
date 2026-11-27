import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getCircle, getCircleRole, leaveCircle, logActivity } from '@/lib/data';

type Params = { params: Promise<{ id: string }> };

/** Members leave directly, without any approval step. */
export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const circleId = Number((await params).id);
  const circle = getCircle(circleId);
  if (!circle) return Response.json({ error: '圈子不存在' }, { status: 404 });

  const role = getCircleRole(circleId, user.id);
  if (!role) return Response.json({ error: '你还不是这个圈子的成员' }, { status: 404 });
  if (role === 'owner') {
    return Response.json({ error: '你是圈子所有者，不能退出；请先删除圈子或转让所有权' }, { status: 400 });
  }

  leaveCircle(circleId, user.id);
  logActivity(user.id, '退出圈子', 'circle', circleId, circle.name);
  return Response.json({ ok: true });
}
