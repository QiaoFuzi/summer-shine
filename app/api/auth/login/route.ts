import { NextResponse } from 'next/server';
import {
  cookieOptions,
  createSession,
  SESSION_COOKIE,
  verifyPassword,
} from '@/lib/auth';
import { getUserByEmail, logActivity } from '@/lib/data';

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const user = getUserByEmail(email);

  if (!user || !(await verifyPassword(password, user.password_hash ?? ''))) {
    return Response.json({ error: '邮箱或密码不正确' }, { status: 401 });
  }

  const token = createSession(user.id);
  logActivity(user.id, '登录', 'user', user.id, '登录成功');

  const response = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      is_system_admin: user.is_system_admin,
      is_frozen: user.is_frozen,
    },
  });
  response.cookies.set(SESSION_COOKIE, token, cookieOptions());
  return response;
}
