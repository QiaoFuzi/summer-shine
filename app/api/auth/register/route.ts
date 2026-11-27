import { NextResponse } from 'next/server';
import { cookieOptions, createSession, hashPassword, SESSION_COOKIE } from '@/lib/auth';
import { createUser, getUserByEmail, logActivity } from '@/lib/data';

export async function POST(request: Request) {
  let body: { email?: string; password?: string; name?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const name = (body.name ?? '').trim();
  const password = body.password ?? '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: '请输入有效的邮箱地址' }, { status: 400 });
  }
  if (name.length < 1 || name.length > 40) {
    return Response.json({ error: '昵称长度需在 1–40 字之间' }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return Response.json({ error: '密码长度需在 8–128 位之间' }, { status: 400 });
  }
  if (getUserByEmail(email)) {
    return Response.json({ error: '该邮箱已被注册' }, { status: 409 });
  }

  const userId = createUser({ email, passwordHash: await hashPassword(password), name });
  const token = createSession(userId);
  logActivity(userId, '注册账号', 'user', userId, name);

  const response = NextResponse.json({
    ok: true,
    user: {
      id: userId,
      name,
      email,
      status: 'pending',
      is_system_admin: 0,
      is_frozen: 0,
    },
  });
  response.cookies.set(SESSION_COOKIE, token, cookieOptions());
  return response;
}
