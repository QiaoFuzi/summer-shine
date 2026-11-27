import { getCurrentUser, hashPassword, verifyPassword } from '@/lib/auth';
import { getUserById, logActivity, setUserPassword } from '@/lib/data';

/** Let a signed-in user change their own password after verifying the old one. */
export async function POST(request: Request) {
  const viewer = await getCurrentUser();
  if (!viewer) return Response.json({ error: '请先登录' }, { status: 401 });

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const currentPassword = body.currentPassword ?? '';
  const newPassword = body.newPassword ?? '';
  if (newPassword.length < 8 || newPassword.length > 128) {
    return Response.json({ error: '新密码长度需在 8–128 位之间' }, { status: 400 });
  }

  const user = getUserById(viewer.id);
  if (!user || !(await verifyPassword(currentPassword, user.password_hash ?? ''))) {
    return Response.json({ error: '当前密码不正确' }, { status: 403 });
  }
  if (await verifyPassword(newPassword, user.password_hash ?? '')) {
    return Response.json({ error: '新密码不能与当前密码相同' }, { status: 400 });
  }

  if (!setUserPassword(user.id, await hashPassword(newPassword))) {
    return Response.json({ error: '修改失败，请重试' }, { status: 400 });
  }
  logActivity(user.id, '修改密码', 'user', user.id, '本人修改密码');
  return Response.json({ ok: true });
}
