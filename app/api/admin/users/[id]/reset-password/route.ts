import { getCurrentUser, hashPassword } from '@/lib/auth';
import { inactiveUserResponse, isSystemAdmin } from '@/lib/access';
import { getUserById, logActivity, setUserPassword } from '@/lib/data';

type Params = { params: Promise<{ id: string }> };

/** System administrator forcibly resets any account's password. */
export async function POST(request: Request, { params }: Params) {
  const admin = await getCurrentUser();
  if (!admin) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(admin);
  if (blocked) return blocked;
  if (!isSystemAdmin(admin)) {
    return Response.json({ error: '你没有系统管理员权限' }, { status: 403 });
  }

  const targetId = Number((await params).id);
  const target = getUserById(targetId);
  if (!target) return Response.json({ error: '用户不存在' }, { status: 404 });

  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  const password = body.password ?? '';
  if (password.length < 8 || password.length > 128) {
    return Response.json({ error: '密码长度需在 8–128 位之间' }, { status: 400 });
  }

  if (!setUserPassword(targetId, await hashPassword(password))) {
    return Response.json({ error: '重置失败，请重试' }, { status: 400 });
  }
  logActivity(
    admin.id,
    '重置用户密码',
    'user',
    targetId,
    `${target.name} · ${target.email}`,
  );
  return Response.json({ ok: true });
}
