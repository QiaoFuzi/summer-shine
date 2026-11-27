import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  applyToCircle,
  canManageCircle,
  getCircle,
  listPendingJoinRequests,
  logActivity,
} from '@/lib/data';

type Params = { params: Promise<{ id: string }> };

/** Managers review applications for their own circle. */
export async function GET(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const circleId = Number((await params).id);
  if (!getCircle(circleId)) return Response.json({ error: '圈子不存在' }, { status: 404 });
  if (!canManageCircle(circleId, user.id)) {
    return Response.json({ error: '你没有管理该圈子的权限' }, { status: 403 });
  }
  return Response.json({ requests: listPendingJoinRequests(circleId) });
}

/** Apply to join a circle; the application stays pending until a manager reviews it. */
export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const circleId = Number((await params).id);

  let body: { message?: string } = {};
  try {
    body = await request.json();
  } catch {
    // An empty body is fine; the application message is optional.
  }

  const result = applyToCircle(circleId, user.id, String(body.message ?? ''));
  if (!result.ok) return Response.json({ error: result.error }, { status: 409 });

  const circle = getCircle(circleId);
  logActivity(user.id, '申请加入圈子', 'circle', circleId, circle?.name ?? '');
  return Response.json({ ok: true, id: result.id });
}
