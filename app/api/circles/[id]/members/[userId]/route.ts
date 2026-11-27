import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  getCircle,
  getCircleRole,
  logActivity,
  setCircleMemberRole,
} from '@/lib/data';

type Params = { params: Promise<{ id: string; userId: string }> };

/** Only the circle owner may authorize an existing member as admin or member. */
export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const { id, userId: targetIdStr } = await params;
  const circleId = Number(id);
  const targetId = Number(targetIdStr);
  const circle = getCircle(circleId);
  if (!circle) return Response.json({ error: '圈子不存在' }, { status: 404 });
  if (getCircleRole(circleId, user.id) !== 'owner') {
    return Response.json({ error: '只有所有者可以授权成员身份' }, { status: 403 });
  }
  if (targetId === circle.owner_id) {
    return Response.json({ error: '不能修改圈子所有者的身份' }, { status: 400 });
  }

  let body: { role?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  if (body.role !== 'admin' && body.role !== 'member') {
    return Response.json({ error: '成员身份无效' }, { status: 400 });
  }
  if (!getCircleRole(circleId, targetId)) {
    return Response.json({ error: '该用户不是圈子成员' }, { status: 404 });
  }
  if (!setCircleMemberRole(circleId, targetId, body.role)) {
    return Response.json({ error: '无法修改该成员身份' }, { status: 400 });
  }

  logActivity(
    user.id,
    '授权成员身份',
    'circle',
    circleId,
    `${body.role === 'admin' ? '管理员' : '成员'} · ${circle.name}`,
  );
  return Response.json({ ok: true });
}
