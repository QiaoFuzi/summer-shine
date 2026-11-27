import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse, isSystemAdmin } from '@/lib/access';
import {
  getUserById,
  logActivity,
  setUserFrozen,
  setUserStatus,
} from '@/lib/data';
import type { UserStatus } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  if (!isSystemAdmin(user)) {
    return Response.json({ error: '你没有系统管理员权限' }, { status: 403 });
  }

  const targetId = Number((await params).id);
  const target = getUserById(targetId);
  if (!target) return Response.json({ error: '用户不存在' }, { status: 404 });

  let body: { status?: string; frozen?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const hasStatus = body.status !== undefined;
  const hasFrozen = body.frozen !== undefined;
  if (hasStatus === hasFrozen) {
    return Response.json({ error: '请单独提交 status 或 frozen' }, { status: 400 });
  }

  if (hasFrozen) {
    if (typeof body.frozen !== 'boolean') {
      return Response.json({ error: '冻结状态无效' }, { status: 400 });
    }
    if (target.id === user.id) {
      return Response.json({ error: '不能冻结自己的账号' }, { status: 400 });
    }
    if (target.is_system_admin === 1) {
      return Response.json({ error: '不能冻结系统管理员' }, { status: 400 });
    }
    if (!setUserFrozen(targetId, body.frozen)) {
      return Response.json({ error: '无法修改该用户状态' }, { status: 400 });
    }
    logActivity(
      user.id,
      body.frozen ? '冻结账号' : '解冻账号',
      'user',
      targetId,
      `${target.name} · ${target.email}`,
    );
    return Response.json({ ok: true, is_frozen: body.frozen });
  }

  if (target.id === user.id) {
    return Response.json({ error: '不能修改自己的审批状态' }, { status: 400 });
  }
  if (target.is_system_admin === 1) {
    return Response.json({ error: '不能修改系统管理员的审批状态' }, { status: 400 });
  }
  if (body.status !== 'active' && body.status !== 'rejected') {
    return Response.json({ error: '审批状态无效' }, { status: 400 });
  }
  if (!setUserStatus(targetId, body.status as UserStatus)) {
    return Response.json({ error: '无法修改该用户状态' }, { status: 400 });
  }

  logActivity(
    user.id,
    body.status === 'active' ? '通过账号审批' : '拒绝账号审批',
    'user',
    targetId,
    `${target.name} · ${target.email}`,
  );
  return Response.json({ ok: true, status: body.status });
}
