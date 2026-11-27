import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  canManageCircle,
  getCircle,
  logActivity,
  reviewJoinRequest,
  withdrawJoinRequest,
} from '@/lib/data';

type Params = { params: Promise<{ id: string; requestId: string }> };

/** Approve or reject a pending application (owner / admin only). */
export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const { id, requestId: rawId } = await params;
  const circleId = Number(id);
  const requestId = Number(rawId);
  if (!getCircle(circleId)) return Response.json({ error: '圈子不存在' }, { status: 404 });
  if (!canManageCircle(circleId, user.id)) {
    return Response.json({ error: '你没有管理该圈子的权限' }, { status: 403 });
  }

  let body: { approve?: boolean; note?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  if (typeof body.approve !== 'boolean') {
    return Response.json({ error: '请选择通过或拒绝' }, { status: 400 });
  }

  const result = reviewJoinRequest(requestId, user.id, body.approve, String(body.note ?? ''));
  if (!result.ok) return Response.json({ error: result.error }, { status: 404 });

  logActivity(
    user.id,
    result.approved ? '通过入圈申请' : '拒绝入圈申请',
    'circle',
    circleId,
    `申请 #${requestId}`,
  );
  return Response.json({ ok: true, approved: result.approved });
}

/** Applicants may withdraw their own pending application at any time. */
export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const { requestId: rawId } = await params;
  const requestId = Number(rawId);
  if (!withdrawJoinRequest(requestId, user.id)) {
    return Response.json({ error: '申请不存在、已处理或不属于你' }, { status: 404 });
  }
  return Response.json({ ok: true });
}
